class_name Dusman extends Node3D
const T := {"drone": {"hp": 45.0, "r": 0.8, "y": 3.2, "sp": 5.5, "cd": 1.7, "dm": 7.0, "cr": 20, "far": 11.0}, "guard": {"hp": 85.0, "r": 1.0, "y": 1.35, "sp": 3.6, "cd": 1.5, "dm": 9.0, "cr": 35, "far": 13.0}, "heavy": {"hp": 260.0, "r": 1.5, "y": 1.95, "sp": 2.5, "cd": 2.4, "dm": 12.0, "cr": 90, "far": 10.0}, "pylon": {"hp": 130.0, "r": 1.3, "y": 2.0, "sp": 0.0, "cd": 99.0, "dm": 0.0, "cr": 0, "far": 0.0}, "boss": {"hp": 1500.0, "r": 3.0, "y": 7.0, "sp": 3.0, "cd": 1.7, "dm": 11.0, "cr": 0, "far": 15.0}}
var o: Node
var tur := ""
var hp := 1.0
var enb := 1.0
var d: Dictionary
var gorev := false
var acik := false
var kalkan := false
var bek := 1.0
var sersem := 0.0
var par := 0.0
var ph := randf() * 6
var v := Vector3.ZERO
var n := 0
var ofke := false
var g := Node3D.new()
var mat: ShaderMaterial
var bacak: Array = []
var rotor: Array = []
var halka: Array = []
var km: MeshInstance3D
var cb: CharacterBody3D
func kur(oyun: Node, k: String, x: float, z: float, gor: bool, ac: bool) -> void:
	o = oyun
	tur = k
	d = T[k]
	hp = d.hp
	enb = hp
	gorev = gor
	acik = ac
	bek = randf_range(0.6, 2.0)
	position = Vector3(x, d.y, z)
	add_child(g)
	var W: Dunya = o.W
	mat = W.govde(Color(1.0, 0.36, 0.26) if k == "heavy" else Color.WHITE)
	W.parca("guard" if k == "heavy" else k, mat, g)
	if k == "drone":
		for s in [-1, 1]:
			var r := W.parca("rotor", mat, g, false)
			r.position = Vector3(s * 1.12, 0.78, 0)
			rotor.append(r)
	if k in ["guard", "heavy"]:
		g.scale = Vector3.ONE * (1.6 if k == "heavy" else 1.12)
		for s in [-1, 1]:
			var a := W.parca("legU", mat, g)
			a.position = Vector3(s * 0.25, -0.14, 0)
			var b := W.parca("legD", mat, a)
			b.position = Vector3(0, -0.46, 0.105)
			bacak.append([a, b, s])
	if k == "boss":
		for i in 3:
			halka.append(W.parca("ring%d" % i, mat, g))
		km = MeshInstance3D.new()
		var sm := SphereMesh.new()
		sm.radius = 3.0
		sm.height = 6.0
		km.mesh = sm
		km.material_override = W.huzme(2, Color(0.15, 1.6, 1.35), 0.3)
		km.layers = 2
		g.add_child(km)
		kalkan = true
	if d.sp > 0:
		cb = CharacterBody3D.new()
		var c := CollisionShape3D.new()
		var s := SphereShape3D.new()
		s.radius = minf(d.r, 1.1) * 0.85
		c.shape = s
		cb.add_child(c)
		cb.collision_layer = 0
		cb.collision_mask = 1
		cb.motion_mode = CharacterBody3D.MOTION_MODE_FLOATING
		cb.top_level = true
		o.add_child(cb)
		cb.global_position = Vector3(x, 1.4, z)
func _exit_tree() -> void:
	if cb:
		cb.queue_free()
func guncelle(dt: float) -> void:
	var P: Vector3 = o.P
	var dx := P.x - position.x
	var dz := P.z - position.z
	var m := maxf(0.01, Vector2(dx, dz).length())
	bek -= dt
	par = maxf(0, par - dt * 6)
	sersem = maxf(0, sersem - dt)
	if not acik and m < 26:
		acik = true
	if not gorev and m > (75.0 if acik else 130.0):
		o.sil(self)
		return
	var st := sersem > 0
	mat.set_shader_parameter("vurus", par * 0.35)
	mat.set_shader_parameter("isik_renk", Vector3(0.05, 0.4, 0.6) if st else Vector3.ONE)
	visible = m < 170
	if acik and not st:
		g.rotation.y = lerp_angle(g.rotation.y, atan2(dx, dz), minf(1, dt * 5))
	var w := Vector3.ZERO
	if acik and not st and d.sp > 0 and m < 90:
		var s := 1.0 if sin(ph * 0.13 + d.r * 9) > 0 else -1.0
		var k: float = 1.0 if m > d.far else (-0.8 if m < d.far * 0.55 else 0.0)
		w = Vector3(dx * k + dz * s * 0.55, 0, dz * k - dx * s * 0.55) / m * d.sp
		for f in o.dusmanlar:
			if f != self:
				var a: Vector3 = position - f.position
				a.y = 0
				var l := a.length()
				if l < d.r + f.d.r + 0.4 and l > 0.01:
					w += a / l * 4
	if tur == "boss" and Vector2(position.x - 120, position.z + 120).length() > 22:
		w = Vector3(120 - position.x, 0, -120 - position.z) * 0.3
	v = v.lerp(w, minf(1, dt * 4))
	ph += dt * (v.length() * 2.2 + 0.6)
	if cb:
		cb.velocity = v * o.hk
		cb.move_and_slide()
		cb.global_position.y = 1.4
		position.x = cb.global_position.x
		position.z = cb.global_position.z
	var t: float = o.t
	if tur == "drone":
		position.y = lerpf(position.y, 1.2 if st else 3.2 + sin(t * 2 + ph * 0.2) * 0.5, dt * 3)
		g.rotation.z = lerpf(g.rotation.z, 0.4 if st else 0.0, dt * 4)
		for r in rotor:
			r.rotation.y += dt * 30
	for b in bacak:
		var a := minf(1, v.length() / 2.5)
		var s: float = sin(ph + (0.0 if b[2] > 0 else PI))
		(b[0] as Node3D).rotation = Vector3(-s * 0.55 * a - 0.12, 0, b[2] * 0.1)
		(b[1] as Node3D).rotation.x = 0.25 + maxf(0, cos(ph + (0.0 if b[2] > 0 else PI))) * 0.8 * a
	if bacak:
		position.y = d.y + absf(cos(ph)) * 0.06
		g.rotation.x = lerpf(g.rotation.x, 0.35 if st else 0.04, dt * 6)
	if halka:
		position.y = 6.4 + sin(t) * 0.7
		for i in 3:
			(halka[i] as Node3D).rotation += Vector3((0.5 + i * 0.25) * (1 if i % 2 else -1), 0.7 - i * 0.2, 0) * dt
		km.visible = kalkan
	if tur == "pylon":
		g.rotation.y += dt * 0.6
	if not acik or st or bek > 0 or d.dm <= 0 or m > 45:
		return
	var hed := P + Vector3(0, 1.1, 0)
	var y := (hed - position)
	var L := y.length()
	y /= L
	if tur == "boss":
		n += 1
		bek = 1.15 if hp < enb * 0.5 else 1.75
		if hp < enb * 0.5 and not ofke:
			ofke = true
			kalkan = true
			o.direkler(3)
			o.dogur("guard", o.yakin(Vector3(120, 0, -120), 14, 24), true, true)
			o.dogur("drone", o.yakin(Vector3(120, 0, -120), 14, 24), true, true)
			o.H.duyur("Bekçi kalkanını yeniledi")
		match n % 3:
			0:
				o.darbe(position)
			1:
				for i in range(-3, 4):
					o.mermi(position + y * 2.5, y.rotated(Vector3.UP, i * 0.13), 17, d.dm)
			2:
				for i in 18:
					var a := i / 18.0 * TAU + n
					o.mermi(Vector3(position.x, 1.2, position.z), Vector3(sin(a), 0, cos(a)), 10, d.dm)
		o.S.cal("dusman_ates")
	elif o.gorur(position, hed):
		bek = d.cd * randf_range(0.8, 1.3)
		var nk: Vector3 = hed + o.hizv * L / 19 * 0.5
		y = (nk - position).normalized()
		for i in (range(-2, 3) if tur == "heavy" else range(1)):
			o.mermi(position + y * d.r * 0.8, y.rotated(Vector3.UP, i * 0.12 + randf_range(-0.03, 0.03)), 19, d.dm)
		o.S.cal("dusman_ates", -4)
	else:
		bek = 0.3
