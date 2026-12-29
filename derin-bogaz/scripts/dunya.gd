class_name Dunya extends Node3D
# Kentin sahneye kurulması, yansıma kamerası, trafik, halk, yağmur
var K: Dictionary
var zemin: ShaderMaterial
var yv := SubViewport.new()
var yk := Camera3D.new()
var su: Image
var env: Environment
var ay: DirectionalLight3D
var ucak: MultiMesh
var uc: Array = []
var halk: Array[MultiMesh] = []
var hk: Array = []
var tekne: Array = []
var kirmizi: MultiMeshInstance3D
var t := 0.0
var sira := 0
var deri: Texture2D = load("res://assets/tex/fabric_leather_01_n.jpg")
var mn: Texture2D = load("res://assets/tex/rusty_painted_metal_n.jpg")
var md: Texture2D = load("res://assets/tex/rusty_painted_metal_d.jpg")
static func bogaz(z: float) -> float:
	return 10.0 + 30.0 * sin(z / 70.0)
func suda(p: Vector3) -> bool:
	return absf(p.x) > 238 or absf(p.z) > 238 or su.get_pixel(int((p.x + 240) / 480 * su.get_width()), int((p.z + 240) / 480 * su.get_height())).r > 0.5
func govde(boya := Color.WHITE, isik := Color.WHITE, guc := 3.2, h := false) -> ShaderMaterial:
	var m := ShaderMaterial.new()
	m.shader = load("res://shaders/govde.gdshader")
	m.set_shader_parameter("deri", deri)
	m.set_shader_parameter("metal_n", mn)
	m.set_shader_parameter("metal_d", md)
	m.set_shader_parameter("boya", boya)
	m.set_shader_parameter("isik_renk", Vector3(isik.r, isik.g, isik.b))
	m.set_shader_parameter("guc", guc)
	m.set_shader_parameter("halk", h)
	return m
func parca(ad: String, m: Material, ata: Node, golge := true) -> MeshInstance3D:
	var o := MeshInstance3D.new()
	o.mesh = load("res://assets/bake/x_%s.res" % ad)
	o.material_override = m
	o.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if golge else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	ata.add_child(o)
	return o
func huzme(tur: float, c: Color, g := 1.0) -> ShaderMaterial:
	var m := ShaderMaterial.new()
	m.shader = load("res://shaders/huzme.gdshader")
	m.set_shader_parameter("tur", tur)
	m.set_shader_parameter("renk", Vector3(c.r, c.g, c.b))
	m.set_shader_parameter("guc", g)
	return m
func coklu(mesh: Mesh, n: int, mat: Material = null, ozel := false, lay := 1) -> MultiMeshInstance3D:
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.use_custom_data = ozel
	mm.mesh = mesh
	mm.instance_count = n
	var o := MultiMeshInstance3D.new()
	o.multimesh = mm
	o.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	o.layers = lay
	if mat:
		o.material_override = mat
	add_child(o)
	return o
func kur() -> void:
	K = JSON.parse_string(FileAccess.get_file_as_string("res://assets/bake/kent.json"))
	su = (load("res://assets/gen/water.png") as Texture2D).get_image()
	if su.is_compressed():
		su.decompress()
	var sky := Sky.new()
	var sm := ShaderMaterial.new()
	sm.shader = load("res://shaders/gok.gdshader")
	sky.sky_material = sm
	sky.process_mode = Sky.PROCESS_MODE_QUALITY
	sky.radiance_size = Sky.RADIANCE_SIZE_128
	env = Environment.new()
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.32, 0.62, 0.64)
	env.ambient_light_energy = 0.32
	env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	env.fog_enabled = true
	env.fog_light_color = Color(0.055, 0.15, 0.165)
	env.fog_density = 0.0052
	env.fog_sky_affect = 0.0
	env.fog_height = 6.0
	env.fog_height_density = 0.012
	env.fog_aerial_perspective = 0.25
	var env2: Environment = env.duplicate()
	env2.sky = sky
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.tonemap_exposure = 1.25
	env.tonemap_white = 5.0
	env.glow_enabled = true
	env.glow_intensity = 0.75
	env.glow_strength = 1.05
	env.glow_bloom = 0.04
	env.glow_hdr_threshold = 0.95
	env.glow_blend_mode = Environment.GLOW_BLEND_MODE_ADDITIVE
	env.adjustment_enabled = true
	env.adjustment_contrast = 1.07
	env.adjustment_saturation = 1.12
	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)
	ay = DirectionalLight3D.new()
	ay.light_color = Color(0.62, 0.86, 0.84)
	ay.light_energy = 0.5
	add_child(ay)
	ay.look_at_from_position(Vector3(20, 34, -38), Vector3.ZERO)
	ay.shadow_enabled = true
	ay.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL
	ay.directional_shadow_max_distance = 26.0
	ay.shadow_blur = 1.4
	for f in ResourceLoader.list_directory("res://assets/bake"):
		if not f.begins_with("c_"):
			continue
		var o := MeshInstance3D.new()
		o.mesh = load("res://assets/bake/" + f)
		o.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(o)
		if "_d" in f:
			o.layers = 2
			o.visibility_range_end = 75.0
	var govdeler := StaticBody3D.new()
	add_child(govdeler)
	for s in K.solids:
		var c := CollisionShape3D.new()
		var b := BoxShape3D.new()
		b.size = Vector3(s[2], s[4], s[3])
		c.shape = b
		c.position = Vector3(s[0], s[5] + s[4] / 2, s[1])
		govdeler.add_child(c)
	# zemin ve harita sınırı: kalın kutular
	for q in [[Vector3(0, -5, 0), Vector3(520, 10, 520)], [Vector3(-244, 20, 0), Vector3(20, 60, 520)], [Vector3(244, 20, 0), Vector3(20, 60, 520)], [Vector3(0, 20, -244), Vector3(520, 60, 20)], [Vector3(0, 20, 244), Vector3(520, 60, 20)]]:
		var c := CollisionShape3D.new()
		var w := BoxShape3D.new()
		w.size = q[1]
		c.shape = w
		c.position = q[0]
		govdeler.add_child(c)
	# eşyalar 80 m'lik hücrelere bölünür ki görünmeyenler hiç çizilmesin
	for n in K.props:
		var hc := {}
		for p in K.props[n]:
			var k := Vector2i(floori((p[0] + 240) / 80), floori((p[2] + 240) / 80))
			if not hc.has(k):
				hc[k] = []
			hc[k].append(p)
		for k in hc:
			var lamba: bool = n == "street_lamp_01" # direkler kent mesh'inde; burada yalnız ışık hüzmesi
			var i := 0
			if not lamba:
				var o := coklu(load("res://assets/bake/p_%s.res" % n), hc[k].size(), null, false, 2)
				o.visibility_range_end = 85.0
				for p in hc[k]:
					o.multimesh.set_instance_transform(i, Transform3D(Basis(Vector3.UP, p[3]).scaled(Vector3.ONE * p[4]), Vector3(p[0], p[1], p[2])))
					i += 1
			if lamba:
				var cm := CylinderMesh.new()
				cm.top_radius = 0.16
				cm.bottom_radius = 2.3
				cm.height = 3.7
				cm.cap_top = false
				cm.cap_bottom = false
				cm.radial_segments = 14
				cm.rings = 1
				var h := coklu(cm, hc[k].size(), huzme(0, Color.WHITE), true, 2)
				h.visibility_range_end = 110.0
				i = 0
				for p in hc[k]:
					h.multimesh.set_instance_transform(i, Transform3D(Basis.IDENTITY, Vector3(p[0], 1.85, p[2])))
					h.multimesh.set_instance_custom_data(i, lamba_renk(p[0], p[2]))
					i += 1
	var pm := PlaneMesh.new()
	pm.size = Vector2(1500, 1500)
	zemin = ShaderMaterial.new()
	zemin.shader = load("res://shaders/zemin.gdshader")
	zemin.set_shader_parameter("su", load("res://assets/gen/water.png"))
	zemin.set_shader_parameter("alb", load("res://assets/tex/rectangular_paving_d.jpg"))
	zemin.set_shader_parameter("nor", load("res://assets/tex/rectangular_paving_n.jpg"))
	var z := MeshInstance3D.new()
	z.mesh = pm
	z.material_override = zemin
	z.layers = 2
	z.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(z)
	add_child(yv)
	yv.add_child(yk)
	yk.cull_mask = 1
	yk.environment = env2
	yk.far = 190.0
	yv.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	yv.positional_shadow_atlas_size = 0
	yv.msaa_3d = Viewport.MSAA_DISABLED
	yv.mesh_lod_threshold = 4.0
	zemin.set_shader_parameter("yansima", yv.get_texture())
	# trafik
	ucak = coklu(load("res://assets/bake/x_fly.res"), 80, govde(Color(0.42, 0.52, 0.5), Color.WHITE, 4.0)).multimesh
	for i in 80:
		uc.append([randi() % 2 == 0, (randi() % 11 - 5) * 40 + (2.6 if i % 2 else -2.6), 17.0 + (randi() % 5) * 7, (1.0 if i % 2 else -1.0) * randf_range(11, 25), randf_range(-300, 300), randf_range(0.8, 1.7)])
	# halk
	var renk := [Color(0.45, 0.13, 0.08), Color(0.08, 0.27, 0.26), Color(0.42, 0.32, 0.18), Color(0.16, 0.2, 0.24), Color(0.3, 0.11, 0.17), Color(0.5, 0.45, 0.36)]
	for q in [["halk", 64], ["halk2", 44]]:
		var m := coklu(load("res://assets/bake/x_%s.res" % q[0]), q[1], govde(Color.WHITE, Color.WHITE, 3.2, true), true).multimesh
		halk.append(m)
		for i in q[1]:
			var c: Color = renk.pick_random()
			c.a = randf()
			m.set_instance_custom_data(i, c)
			hk.append({"m": halk.size() - 1, "i": i, "v": randi() % 2 == 0, "l": (randi() % 11 - 5) * 40 + (4.7 if randi() % 2 else -4.7), "p": randf_range(-230, 230), "s": (1.0 if randi() % 2 else -1.0) * randf_range(0.8, 1.6), "k": 0.0, "pos": Vector3.ZERO, "b": randf_range(0.93, 1.07)})
	for i in 11:
		var g := Node3D.new()
		add_child(g)
		parca("boat", govde([Color(0.5, 0.13, 0.07), Color(0.07, 0.3, 0.29), Color(0.55, 0.42, 0.22)][i % 3]), g, false)
		tekne.append([g, -215.0 + i * 41, 1.0 if i % 2 else -1.0])
	var sp := SphereMesh.new()
	sp.radius = 0.28
	sp.height = 0.56
	sp.radial_segments = 6
	sp.rings = 3
	var rm := StandardMaterial3D.new()
	rm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	rm.albedo_color = Color(4, 0.4, 0.25)
	kirmizi = coklu(sp, K.reds.size(), rm)
	for i in K.reds.size():
		kirmizi.multimesh.set_instance_transform(i, Transform3D(Basis.IDENTITY, Vector3(K.reds[i][0], K.reds[i][1], K.reds[i][2])))
	# yağmur
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i in 1100:
		var p := Vector3(randf_range(-22, 22), randf_range(0, 24), randf_range(-22, 22))
		for u in [Vector2(0, 0), Vector2(1, 0), Vector2(1, 1), Vector2(0, 0), Vector2(1, 1), Vector2(0, 1)]:
			st.set_uv(u)
			st.add_vertex(p)
	var y := MeshInstance3D.new()
	y.mesh = st.commit()
	y.custom_aabb = AABB(Vector3.ONE * -900, Vector3.ONE * 1800)
	y.layers = 2
	var ym := ShaderMaterial.new()
	ym.shader = load("res://shaders/yagmur.gdshader")
	y.material_override = ym
	y.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(y)
func lamba_renk(x: float, z: float) -> Color:
	var im: Image = isik_img()
	var c := im.get_pixel(clampi(int((x + 240) / 480 * im.get_width()), 0, im.get_width() - 1), clampi(int((z + 240) / 480 * im.get_height()), 0, im.get_height() - 1))
	var m := maxf(c.r, maxf(c.g, maxf(c.b, 0.01)))
	return Color(pow(c.r / m, 2), pow(c.g / m, 2), pow(c.b / m, 2))
var _ii: Image
func isik_img() -> Image:
	if not _ii:
		_ii = (load("res://assets/gen/light.png") as Texture2D).get_image()
		if _ii.is_compressed():
			_ii.decompress()
	return _ii
func kalite(q: int) -> void:
	var w := get_window().size
	var o: float = [0.0, 0.34, 0.5][q]
	zemin.set_shader_parameter("yansima_var", 1.0 if q else 0.0)
	yv.render_target_update_mode = SubViewport.UPDATE_ALWAYS if q else SubViewport.UPDATE_DISABLED
	if q:
		yv.size = Vector2i(maxi(64, int(w.x * o * 0.8)), maxi(64, int(w.y * o * 0.8)))
	get_viewport().scaling_3d_scale = [0.6, 0.78, 1.0][q]
	get_viewport().msaa_3d = Viewport.MSAA_DISABLED if q == 0 else Viewport.MSAA_2X
	ay.shadow_enabled = q > 0
	env.glow_enabled = true
func guncelle(dt: float, k: Camera3D) -> void:
	t += dt
	kirmizi.visible = fmod(t, 1.6) < 1.0
	var b := k.global_basis
	var p := k.global_position
	var a := func(v: Vector3) -> Vector3: return Vector3(v.x, -v.y, v.z)
	yk.global_transform = Transform3D(Basis(a.call(b.x), -a.call(b.y), a.call(b.z)), a.call(p))
	yk.fov = k.fov
	yk.keep_aspect = k.keep_aspect
	yk.near = 0.1
	for i in uc.size():
		var q: Array = uc[i]
		q[4] += q[3] * dt
		if absf(q[4]) > 310:
			q[4] *= -0.99
		var y := PI if q[3] < 0 else 0.0
		if not q[0]:
			y += PI / 2
		ucak.set_instance_transform(i, Transform3D(Basis(Vector3.UP, y).scaled(Vector3.ONE * q[5]), Vector3(q[1] if q[0] else q[4], q[2] + sin(t + i) * 0.3, q[4] if q[0] else q[1])))
	for h in hk:
		h.k = maxf(0, h.k - dt)
		h.p += h.s * dt * (3.4 if h.k > 0 else 1.0)
		if absf(h.p) > 230:
			h.s *= -1
		var x: float = h.l if h.v else h.p
		var z: float = h.p if h.v else h.l
		h.pos = Vector3(x, 0, z)
		var gz: bool = (h.i + sira) % 6 == 0
		if gz:
			h["g"] = suda(h.pos) or Vector2(x - 120, z + 120).length() < 40
		var y := PI if h.s < 0 else 0.0
		if not h.v:
			y += PI / 2
		halk[h.m].set_instance_transform(h.i, Transform3D(Basis(Vector3.UP, y).scaled(Vector3.ONE * h.b), h.pos if not h.get("g", true) else Vector3(0, -50, 0)))
	sira += 1
	for i in tekne.size():
		var q: Array = tekne[i]
		q[1] += q[2] * dt * 3
		if absf(q[1]) > 232:
			q[1] *= -0.99
		(q[0] as Node3D).position = Vector3(bogaz(q[1]) + q[2] * 11, sin(t + i) * 0.1 - 0.1, q[1])
		(q[0] as Node3D).rotation = Vector3(sin(t * 0.8 + i) * 0.03, atan2(30.0 / 70 * cos(q[1] / 70), 1) + (PI if q[2] < 0 else 0.0), sin(t * 1.1 + i) * 0.04)
