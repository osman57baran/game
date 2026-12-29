class_name Insan extends Node3D
# İskeletli karakter; bütün hareketler kemik açılarıyla hesaplanır
var sk := Skeleton3D.new()
var mi := MeshInstance3D.new()
var mat: ShaderMaterial
var B := {}
var ph := 0.0
var hiz := 0.0
var nisan := 0.0
var bak := Vector2.ZERO
var yere := 1.0
var binis := 0.0
var dash := 0.0
var t := randf() * 9.0
var egim := 0.0
var atki: MeshInstance3D
var ap: Array[Vector3] = []
var silah: MeshInstance3D
var inis := 0.0
var konusma := 0.0
func kur(ad: String, kemik: Array, m: ShaderMaterial) -> void:
	mat = m
	add_child(sk)
	for b in kemik:
		B[b[0]] = sk.add_bone(b[0])
	for i in kemik.size():
		var b: Array = kemik[i]
		var p := Vector3(b[2], b[3], b[4])
		if int(b[1]) >= 0:
			var q: Array = kemik[int(b[1])]
			sk.set_bone_parent(i, int(b[1]))
			p -= Vector3(q[2], q[3], q[4])
		sk.set_bone_rest(i, Transform3D(Basis.IDENTITY, p))
		sk.set_bone_pose_position(i, p)
	mi.mesh = load("res://assets/bake/x_%s.res" % ad)
	mi.material_override = m
	sk.add_child(mi)
	mi.skin = sk.create_skin_from_rest_transforms()
	mi.skeleton = NodePath("..")
	mi.custom_aabb = AABB(Vector3(-1.2, -0.3, -1.2), Vector3(2.4, 2.6, 2.4))
func silah_tak(m: ShaderMaterial) -> void:
	var at := BoneAttachment3D.new()
	at.bone_name = "handR"
	sk.add_child(at)
	silah = MeshInstance3D.new()
	silah.mesh = load("res://assets/bake/x_gun.res")
	silah.material_override = m
	at.add_child(silah)
	silah.position = Vector3(-0.005, -0.075, 0.018)
	silah.rotation.x = PI / 2
func atki_tak(m: Material) -> void:
	atki = MeshInstance3D.new()
	atki.mesh = ImmediateMesh.new()
	atki.top_level = true
	atki.material_override = m
	atki.custom_aabb = AABB(Vector3(-300, -5, -300), Vector3(600, 60, 600))
	add_child(atki)
	for i in 9:
		ap.append(Vector3.ZERO)
func r(b: String, x: float, y := 0.0, z := 0.0, k := 1.0) -> void:
	var i: int = B[b]
	var q := Quaternion.from_euler(Vector3(x, y, z))
	sk.set_bone_pose_rotation(i, q if k >= 1.0 else sk.get_bone_pose_rotation(i).slerp(q, k))
func guncelle(dt: float) -> void:
	t += dt
	var k := 1.0 - exp(-dt * 16.0)
	var v := clampf(hiz / 7.0, 0.0, 1.3)
	ph += dt * (4.4 + hiz * 1.15) * (1.0 if hiz > 0.3 else 0.0)
	inis = maxf(0.0, inis - dt * 4.0)
	var s := sin(ph)
	var c := cos(ph)
	var nef := sin(t * 1.7)
	var kos := smoothstep(0.35, 0.9, v)
	if binis > 0.5:
		sk.set_bone_pose_position(0, sk.get_bone_pose_position(0).lerp(Vector3(0, 0.93, -0.42), k))
		r("hips", 0.12, 0, -egim * 0.3, k)
		r("spine", 0.28, 0, -egim * 0.2, k)
		r("chest", 0.2, 0, 0, k)
		r("head", -0.42 - bak.y * 0.3, clampf(bak.x, -0.9, 0.9), 0, k)
		for q in [["L", 1.0], ["R", -1.0]]:
			r("thigh" + q[0], -1.18, 0, q[1] * 0.3, k)
			r("shin" + q[0], 1.62, 0, 0, k)
			r("foot" + q[0], -0.1, 0, 0, k)
			r("arm" + q[0], -1.12, 0, q[1] * -0.18, k)
			r("fore" + q[0], -0.42, 0, 0, k)
			r("skirt" + q[0], 0.55 + sin(t * 14.0) * 0.05, 0, q[1] * 0.2, k)
		if nisan > 0.0:
			r("armR", -1.95 - bak.y, clampf(bak.x, -1.2, 1.2), 0.25, k)
			r("foreR", -0.05, 0, 0, k)
	else:
		var hv := 1.0 - yere
		var y := 0.98 - 0.035 * v + absf(c) * 0.055 * v - inis * 0.16 + nef * 0.004
		sk.set_bone_pose_position(0, sk.get_bone_pose_position(0).lerp(Vector3(sin(ph) * 0.018 * v, y - dash * 0.16, 0), k))
		r("hips", 0.05 * kos + dash * 0.5, s * 0.16 * v, c * 0.05 * v - egim, k)
		r("spine", 0.10 * kos + nef * 0.012 + inis * 0.3, -s * 0.18 * v, 0, k)
		r("chest", 0.07 * kos + nef * 0.018, -s * 0.16 * v + (0.35 if nisan > 0.0 else 0.0), 0, k)
		r("head", -0.18 * kos - bak.y * 0.45 + konusma * sin(t * 6.0) * 0.05, clampf(bak.x, -0.9, 0.9) + s * 0.12 * v - (0.35 if nisan > 0.0 else 0.0), konusma * sin(t * 2.3) * 0.04, k)
		for q in [["L", 1.0], ["R", -1.0]]:
			var a: float = s * q[1]
			var b: float = c * q[1]
			var am := lerpf(0.55, 0.92, kos) * minf(v * 1.6, 1.0)
			var th := -a * am - 0.12 * kos
			var sh := (maxf(0.0, b) * lerpf(0.8, 1.75, kos) + 0.12) * minf(v * 1.6, 1.0) + 0.04
			if hv > 0.5:
				th = -0.95 if q[1] > 0 else 0.25
				sh = 1.35 if q[1] > 0 else 0.7
			r("thigh" + q[0], th - inis * 0.7 - dash * 0.4 * q[1], 0, q[1] * (0.03 + 0.05 * (1.0 - v)), k)
			r("shin" + q[0], sh + inis * 1.2 + dash * 0.6, 0, 0, k)
			r("foot" + q[0], clampf(-th * 0.35 - sh * 0.3, -0.6, 0.5) - inis * 0.4, 0, 0, k)
			r("arm" + q[0], a * lerpf(0.4, 0.85, kos) * minf(v * 1.4, 1.0) - 0.05 + hv * 0.3 - konusma * (0.35 + 0.25 * sin(t * 2.1 + q[1])), 0, q[1] * (-0.16 + hv * 0.9 + 0.12 * kos), k)
			r("fore" + q[0], -0.22 - 1.15 * kos - konusma * (0.9 + 0.3 * sin(t * 2.7 + q[1] * 2.0)), 0, 0, k)
			r("skirt" + q[0], clampf(v * 0.55 + maxf(0.0, a) * 0.28 * v + sin(t * 9.0 + q[1]) * 0.05 * v - hv * 0.2 + dash * 0.8, -0.3, 1.2), 0, q[1] * (0.03 + 0.08 * v + hv * 0.25), k)
		if nisan > 0.0:
			r("armR", -1.5 - bak.y - 0.1 * kos, 0.0, 0.22, k * 1.5)
			r("foreR", -0.04, 0, 0, k)
			r("handR", 0, 0, 0, k)
			r("armL", -0.5, 0, -0.1, k)
	if atki:
		_atki(dt)
func _atki(dt: float) -> void:
	var g := sk.global_transform * sk.get_bone_global_pose(B["chest"])
	var o := g * Vector3(0.05, 0.21, -0.12)
	var geri := -global_basis.z
	var im: ImmediateMesh = atki.mesh
	atki.global_transform = Transform3D.IDENTITY
	for i in ap.size():
		var hed := o if i == 0 else ap[i - 1]
		if ap[i].distance_to(o) > 4.0:
			ap[i] = o
		if i == 0:
			ap[0] = o
			continue
		ap[i] += (geri * 1.3 + Vector3(sin(t * 5.0 - i * 0.8) * 0.7, -1.5 + sin(t * 6.3 - i) * 0.5, cos(t * 4.0 - i * 0.7) * 0.4)) * dt
		var d := ap[i] - hed
		ap[i] = hed + d.normalized() * minf(d.length(), 0.13) if d.length() > 0.001 else hed + geri * 0.1
	im.clear_surfaces()
	im.surface_begin(Mesh.PRIMITIVE_TRIANGLE_STRIP)
	var yan := global_basis.x
	for i in ap.size():
		var w := 0.085 * (1.0 - 0.35 * float(i) / ap.size())
		im.surface_set_normal(geri + Vector3(0, 0.4 * sin(t * 5.0 - i), 0))
		im.surface_set_color(Color(0.95, 0.2, 0.1, 0.0))
		im.surface_set_uv(Vector2(-w, i * 0.1))
		im.surface_add_vertex(ap[i] - yan * w)
		im.surface_set_normal(geri)
		im.surface_set_uv(Vector2(w, i * 0.1))
		im.surface_add_vertex(ap[i] + yan * w)
	im.surface_end()
