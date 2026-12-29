"""Build a portable Cycles scene and JPEG from a mountain GLB in Blender 5.3.

  blender -b --factory-startup -P tools/blender_scene.py -- --glb exports/siguniangshan-3d.glb

The default output directory is exports/ at the project root. Supply --out to
choose another directory, and --terrain to use a matching alternate terrain.bin.
"""
import argparse
import json
import math
from pathlib import Path
import struct
import sys

import bpy
from mathutils import Vector
import numpy as np


def options():
    root = Path(__file__).resolve().parent.parent
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--glb", type=Path)
    parser.add_argument("--terrain", type=Path, default=root / "public" / "terrain.bin")
    parser.add_argument("--out", type=Path, default=root / "exports")
    parser.add_argument("--samples", type=int, default=32)
    parser.add_argument("--width", type=int, default=1600)
    parser.add_argument("--preview-only", action="store_true")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
    if args.glb is None:
        site = json.loads((root / "package.json").read_text(encoding="utf-8"))["name"]
        args.glb = root / "exports" / (site + ".glb")
    args.out.mkdir(exist_ok=True, parents=True)
    return args


def load_model(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    bpy.ops.import_scene.gltf(filepath=str(path.resolve()), import_pack_images=True)
    with path.open("rb") as stream:
        stream.seek(12)
        length, kind = struct.unpack("<I4s", stream.read(8))
        if kind != b"JSON":
            raise ValueError("Expected GLB 2.0 JSON chunk")
        info = json.loads(stream.read(length))
    notice = info["asset"].get("copyright")
    if notice:
        bpy.data.texts.new("LICENSE & DATA").write(notice)
    cameras = [obj for obj in scene.objects if obj.type == 'CAMERA']
    if len(cameras) < 13:
        raise ValueError("Expected at least thirteen preset cameras")
    scene.camera = next(c for c in cameras if c.name == "猫鼻梁望四峰")
    scene.name = "四姑娘山 · 三沟一山"
    for obj in cameras:
        obj.data.clip_start = 0.08
        obj.data.clip_end = 60000
        obj.data.display_size = .64
    return scene


def node(tree, kind, x, y, title=""):
    result = tree.nodes.new(kind)
    result.location = x, y
    result.label = title
    return result


def mountains(scene, path):
    """Extend the GLB's detailed central tiles with the same public DEM."""
    # Current GLBs already include the entire 36.864 km square. Do not
    # overlay another DEM at their edges. Allow older core-only exports.
    bpy.context.view_layer.update()
    if any(abs(v) > 16800 for obj in scene.objects if obj.type == 'MESH'
           and obj.name.startswith("地形 ") for corner in obj.bound_box for v in corner[:2]):
        return
    if not path.exists():
        print("No outer elevation file supplied. Keeping the GLB extent.")
        return
    grid = np.fromfile(path, dtype="<i2").reshape((1537, 1537))
    edge = 16384
    step = 64
    # Keep the original vertex spacing along the join. In the distant hills
    # 128 m samples are sufficient. Blender +Y is north, opposite DEM rows.
    axis = np.concatenate((np.arange(-18432, -edge, 128),
                           np.arange(-edge, edge, step),
                           np.arange(edge, 18433, 128)))
    u, v = np.meshgrid(axis, axis)
    x, y = u / 24 + 768, 768 - v / 24
    i, j = np.minimum(x.astype(int), 1535), np.minimum(y.astype(int), 1535)
    a, b = x-i, y-j
    z = ((1-a)*((1-b)*grid[j,i] + b*grid[j+1,i])
         + a*((1-b)*grid[j,i+1] + b*grid[j+1,i+1])) * .25
    for obj in scene.objects:
        if obj.type != 'MESH' or not obj.name.startswith("地形 "):
            continue
        co = np.empty(len(obj.data.vertices) * 3, dtype=np.float32)
        obj.data.vertices.foreach_get("co", co)
        co = co.reshape((-1, 3))
        boundary = co[np.abs(co[:, :2]).max(axis=1) == edge]
        z[np.searchsorted(axis, boundary[:, 1]), np.searchsorted(axis, boundary[:, 0])] = boundary[:, 2]
    w = len(axis)
    keep = np.maximum(abs(u), abs(v)) >= edge
    id_grid = np.full(z.shape, -1, dtype=int)
    id_grid[keep] = np.arange(keep.sum())
    valid = keep[:-1,:-1] & keep[:-1,1:] & keep[1:,:-1] & keep[1:,1:]
    r, c = np.nonzero(valid)
    faces = np.column_stack((id_grid[r,c], id_grid[r,c+1], id_grid[r+1,c+1], id_grid[r+1,c]))
    positions = np.column_stack((u[keep], v[keep], z[keep]))
    mesh = bpy.data.meshes.new("远山 · DEM")
    mesh.from_pydata(positions.tolist(), [], faces.tolist(), shade_flat=False)
    mesh.update()
    distant = bpy.data.objects.new("远山 · DEM", mesh)
    scene.collection.objects.link(distant)
    mat = bpy.data.materials.new("远山 · 林线")
    mesh.materials.append(mat)
    tree = mat.node_tree
    bsdf = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs["Base Color"].default_value = (.063, .103, .052, 1)
    bsdf.inputs["Roughness"].default_value = .96


def haze(mat, start, end, fog):
    # Only the mountain surfaces receive this economical distance haze.
    tree = mat.node_tree
    output = next(n for n in tree.nodes if n.type == 'OUTPUT_MATERIAL')
    previous = output.inputs["Surface"].links[0].from_socket
    x, y = output.location
    output.location.x += 550
    distance = node(tree, "ShaderNodeCameraData", x-240, y+430)
    fade = node(tree, "ShaderNodeMapRange", x, y+440, "大气透视 · 米")
    fade.inputs["From Min"].default_value = start
    fade.inputs["From Max"].default_value = end
    fade.inputs["To Max"].default_value = .472
    fade.interpolation_type = 'SMOOTHSTEP'
    fade.clamp = True
    air = node(tree, "ShaderNodeEmission", x, y-180, "天际")
    air.inputs["Color"].default_value = fog
    mix = node(tree, "ShaderNodeMixShader", x+300, y)
    tree.links.new(distance.outputs["View Distance"], fade.inputs[0])
    tree.links.new(fade.outputs[0], mix.inputs[0])
    tree.links.new(previous, mix.inputs[1])
    tree.links.new(air.outputs[0], mix.inputs[2])
    tree.links.new(mix.outputs[0], output.inputs["Surface"])


def surface_details():
    for mat in bpy.data.materials:
        if mat.name.startswith(("山体", "远山", "幺妹峰", "冰隙", "冰层")):
            haze(mat, 370, 55500, (.076, .133, .246, 1))
        if mat.name.startswith(("山体", "远山", "幺妹峰冰川")):
            tree = mat.node_tree
            bsdf = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')
            location = node(tree, "ShaderNodeTexCoord", -1050, -590)
            detail = node(tree, "ShaderNodeTexNoise", -810, -590)
            tree.links.new(location.outputs["Object"], detail.inputs["Vector"])
            detail.inputs["Scale"].default_value = .095
            detail.inputs["Detail"].default_value = 5.3
            detail.inputs["Roughness"].default_value = .65
            bump = node(tree, "ShaderNodeBump", -340, -580)
            bump.inputs["Strength"].default_value = .69
            bump.inputs["Distance"].default_value = 1.82
            tree.links.new(detail.outputs["Fac"], bump.inputs["Height"])
            tree.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
            if mat.name.startswith("山体"):
                point = node(tree, "ShaderNodeNewGeometry", -1050, 970)
                xyz = node(tree, "ShaderNodeSeparateXYZ", -840, 1010)
                tree.links.new(point.outputs["Position"], xyz.inputs[0])
                amber = node(tree, "ShaderNodeMapRange", -610, 1010, "积雪漫反射")
                amber.inputs["From Min"].default_value = 1250.
                amber.inputs["From Max"].default_value = 2430.
                amber.interpolation_type = 'SMOOTHSTEP'
                tree.links.new(xyz.outputs["Z"], amber.inputs[0])
                high = node(tree, "ShaderNodeMixRGB", -350, 955)
                high.blend_type = "MULTIPLY"
                high.inputs[2].default_value = (1.11, 1.085, 1.021, 1)
                source = bsdf.inputs["Base Color"].links[0].from_socket
                shade = node(tree, "ShaderNodeMixRGB", -640, 760, "背阴坡与谷地")
                shade.blend_type = "MULTIPLY"
                shade.inputs[0].default_value = 1.
                shade.inputs[2].default_value = (.679, .685, .79, 1.)
                tree.links.new(source, shade.inputs[1])
                facing = node(tree, "ShaderNodeVectorMath", -860, 1290, "向阳坡")
                facing.operation = 'DOT_PRODUCT'
                facing.inputs[1].default_value = (-.53, -.65, .574)
                tree.links.new(point.outputs["Normal"], facing.inputs[0])
                strength = node(tree, "ShaderNodeMapRange", -609, 1310)
                strength.inputs["From Min"].default_value = -.28
                strength.inputs["From Max"].default_value = .43
                strength.inputs["To Min"].default_value = .13
                strength.clamp = True
                tree.links.new(facing.outputs["Value"], strength.inputs[0])
                sunlit = node(tree, "ShaderNodeMath", -315, 1420)
                sunlit.operation = 'MULTIPLY'
                tree.links.new(strength.outputs[0], sunlit.inputs[0])
                tree.links.new(amber.outputs[0], sunlit.inputs[1])
                tree.links.new(shade.outputs[0], high.inputs[1])
                tree.links.new(sunlit.outputs[0], high.inputs[0])
                # A narrow, vertical granite grain cuts across the broader
                # relief and the moraine/snow boundary in the vertex colours.
                scale = node(tree, "ShaderNodeVectorMath", -920, -1050, "岩壁节理")
                scale.operation = 'MULTIPLY'
                scale.inputs[1].default_value = (.057, .062, .013)
                tree.links.new(point.outputs["Position"], scale.inputs[0])
                grit = node(tree, "ShaderNodeTexNoise", -695, -1140)
                grit.inputs["Scale"].default_value = 1.
                grit.inputs["Detail"].default_value = 6.7
                grit.inputs["Roughness"].default_value = .617
                grit.inputs["Distortion"].default_value = .42
                tree.links.new(scale.outputs["Vector"], grit.inputs["Vector"])
                grain = node(tree, "ShaderNodeValToRGB", -425, -1090, "岩带冲沟")
                grain.color_ramp.elements[0].position = .318
                grain.color_ramp.elements[1].position = .691
                grain.color_ramp.elements[0].color = (.21, .232, .268, 1.)
                grain.color_ramp.elements[1].color = (1.83, 1.829, 1.893, 1.)
                tree.links.new(grit.outputs["Fac"], grain.inputs["Fac"])
                layers = node(tree, "ShaderNodeMixRGB", 38, 860, "山脊明暗")
                layers.blend_type = "MULTIPLY"
                layers.inputs[0].default_value = .84
                tree.links.new(high.outputs[0], layers.inputs[1])
                tree.links.new(grain.outputs[0], layers.inputs[2])
                tree.links.new(layers.outputs[0], bsdf.inputs["Base Color"])
            if mat.name.startswith("远山"):
                ramp = node(tree, "ShaderNodeValToRGB", -519, 420)
                ramp.color_ramp.elements[0].position = .21
                ramp.color_ramp.elements[1].position = .77
                ramp.color_ramp.elements[0].color = (.017, .037, .018, 1.)
                ramp.color_ramp.elements[1].color = (.147, .157, .109, 1.)
                tree.links.new(detail.outputs["Fac"], ramp.inputs["Fac"])
                point = node(tree, "ShaderNodeNewGeometry", -1050, 905)
                xyz = node(tree, "ShaderNodeSeparateXYZ", -820, 905)
                tree.links.new(point.outputs["Position"], xyz.inputs[0])
                belt = node(tree, "ShaderNodeMapRange", -418, 888)
                belt.inputs["From Min"].default_value = 550.
                belt.inputs["From Max"].default_value = 1510.
                belt.clamp = True
                tree.links.new(xyz.outputs["Z"], belt.inputs[0])
                snow = node(tree, "ShaderNodeValToRGB", -454, 10, "雪沟")
                snow.color_ramp.elements[0].position = .447
                snow.color_ramp.elements[1].position = .67
                snow.color_ramp.elements[0].color = (.056, .059, .078, 1.)
                snow.color_ramp.elements[1].color = (.727, .796, .953, 1.)
                tree.links.new(detail.outputs["Fac"], snow.inputs["Fac"])
                alpine = node(tree, "ShaderNodeMixRGB", -6, 415)
                tree.links.new(belt.outputs[0], alpine.inputs[0])
                tree.links.new(ramp.outputs[0], alpine.inputs[1])
                tree.links.new(snow.outputs[0], alpine.inputs[2])
                tree.links.new(alpine.outputs[0], bsdf.inputs["Base Color"])


def daylight(scene):
    scene.world = bpy.data.worlds.new("山谷 · 晴昼")
    tree = scene.world.node_tree
    tree.nodes.clear()
    output = node(tree, "ShaderNodeOutputWorld", 360, 0)
    sky = node(tree, "ShaderNodeTexSky", -380, 0, "高山大气")
    env = node(tree, "ShaderNodeBackground", 0, 0)
    altitude = math.radians(34.2)
    azimuth = math.radians(218)
    sky.sky_type = 'MULTIPLE_SCATTERING'
    sky.altitude = 3500
    sky.sun_disc = False
    sky.sun_elevation = altitude
    sky.sun_rotation = azimuth
    sky.aerosol_density = 1.02
    env.inputs["Strength"].default_value = .238
    tree.links.new(sky.outputs[0], env.inputs[0])
    # Separate the camera-facing deep blue band from the diffuse sky.
    # This preserves a readable silhouette above the bright eastern face.
    stars = node(tree, "ShaderNodeTexCoord", -940, -610)
    axis = node(tree, "ShaderNodeSeparateXYZ", -713, -610)
    z = node(tree, "ShaderNodeMath", -514, -610)
    z.operation = "ABSOLUTE"
    tree.links.new(stars.outputs["Normal"], axis.inputs[0])
    tree.links.new(axis.outputs["Z"], z.inputs[0])
    ramp = node(tree, "ShaderNodeValToRGB", -294, -623, "峡谷天际线")
    ramp.color_ramp.elements[0].position = .009
    ramp.color_ramp.elements[1].position = .331
    ramp.color_ramp.elements[0].color = (.447, .592, .782, 1)
    ramp.color_ramp.elements[1].color = (.017, .088, .272, 1)
    ramp.color_ramp.elements.new(.153).color = (.116, .252, .544, 1)
    tree.links.new(z.outputs[0], ramp.inputs["Fac"])
    visible = node(tree, "ShaderNodeBackground", 32, -518)
    tree.links.new(ramp.outputs[0], visible.inputs[0])
    choose = node(tree, "ShaderNodeLightPath", -584, 356)
    mix = node(tree, "ShaderNodeMixShader", 258, 82)
    tree.links.new(choose.outputs["Is Camera Ray"], mix.inputs[0])
    tree.links.new(env.outputs[0], mix.inputs[1])
    tree.links.new(visible.outputs[0], mix.inputs[2])
    output.location.x = 545
    tree.links.new(mix.outputs[0], output.inputs[0])
    sun = bpy.data.lights.new("日光", 'SUN')
    sun.energy = 3.89
    sun.color = (1, .899, .753)
    sun.angle = math.radians(1.19)
    light = bpy.data.objects.new("日光", sun)
    scene.collection.objects.link(light)
    direction = Vector((math.cos(altitude)*math.sin(azimuth),
                        math.cos(altitude)*math.cos(azimuth), math.sin(altitude)))
    light.location = direction * 1220
    light.rotation_euler = (-direction).to_track_quat('-Z', 'Y').to_euler()


def render_settings(scene, args):
    scene.render.engine = 'CYCLES'
    cycles = scene.cycles
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for backend in ('OPTIX', 'CUDA', 'METAL', 'HIP', 'ONEAPI'):
        try:
            prefs.compute_device_type = backend
            prefs.get_devices()
        except (TypeError, RuntimeError):
            continue
        if any(d.type == backend for d in prefs.devices):
            for device in prefs.devices:
                device.use = device.type == backend
            cycles.device = 'GPU'
            break
    cycles.samples = args.samples
    cycles.use_denoising = True
    cycles.use_adaptive_sampling = True
    cycles.adaptive_threshold = .045
    cycles.max_bounces = 5
    cycles.diffuse_bounces = 2
    cycles.glossy_bounces = 3
    cycles.transparent_max_bounces = 32
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.view_settings.exposure = .21
    scene.render.resolution_x = args.width
    scene.render.resolution_y = round(args.width * 9/16)
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.quality = 95
    scene.render.filepath = "//" + args.glb.stem + ".jpg"
    for screen in bpy.data.screens:
        for area in screen.areas:
            for space in area.spaces:
                # Do not store the workstation's home folder in the Shading
                # workspace file browser, even in the unused directory buffer.
                if space.type == 'FILE_BROWSER' and space.params:
                    space.params.directory = b"//" + b"./" * 250
                    space.params.directory = b"//"
            if area.type != "VIEW_3D":
                continue
            space = area.spaces.active
            space.clip_end = 60000
            space.clip_start = .08
            space.camera = scene.camera
            space.overlay.show_overlays = False
            space.region_3d.view_perspective = 'CAMERA'
            space.shading.type = 'MATERIAL'
            space.shading.use_scene_lights = True
            space.shading.use_scene_world = True


def main():
    args = options()
    scene = load_model(args.glb)
    mountains(scene, args.terrain)
    surface_details()
    daylight(scene)
    render_settings(scene, args)
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = scene.camera
    bpy.ops.file.pack_all()
    for image in bpy.data.images:
        if image.source == 'FILE' and not image.packed_file:
            raise RuntimeError("Texture not packed: " + image.name)
        if image.packed_file:
            suffix = '.jpg' if image.file_format == 'JPEG' else '.png'
            image.filepath_raw = "//textures/" + image.name + suffix
            for entry in image.packed_files:
                entry.filepath = image.filepath_raw
    if not args.preview_only:
        bpy.context.preferences.filepaths.save_version = 0
        bpy.ops.wm.save_as_mainfile(filepath=str((args.out / args.glb.name).with_suffix('.blend').resolve()),
                                    compress=True, relative_remap=False)
    scene.render.filepath = str((args.out / args.glb.name).with_suffix('.jpg').resolve())
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    main()
