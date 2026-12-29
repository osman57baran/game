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
var bosalt := 0.0 # çatışmada sokak boşalır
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
static var _sm: ShaderMaterial
static func silah_mat() -> ShaderMaterial:
	if not _sm:
		_sm = ShaderMaterial.new()
		_sm.shader = load("res://shaders/govde.gdshader")
		_sm.set_shader_parameter("deri", load("res://assets/tex/fabric_leather_01_n.jpg"))
		_sm.set_shader_parameter("metal_n", load("res://assets/tex/rusty_painted_metal_n.jpg"))
		_sm.set_shader_parameter("metal_d", load("res://assets/tex/rusty_painted_metal_d.jpg"))
	return _sm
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
	env.ambient_light_color = Color(0.36, 0.44, 0.78)
	env.ambient_light_energy = 0.32
	env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	env.fog_enabled = true
	env.fog_light_color = Color(0.115, 0.085, 0.23)
	env.fog_density = 0.0052
	env.fog_sky_affect = 0.0
	env.fog_height = 6.0
	env.fog_height_density = 0.012
	env.fog_aerial_perspective = 0.72 # hava perspektifi: uzak binalar gökyüzünün rengine karışır
	env.fog_sun_scatter = 0.22
	var env2: Environment = env.duplicate()
	env2.sky = sky
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.tonemap_exposure = 1.25
	env.tonemap_white = 5.0
	env.glow_enabled = true
	env.glow_intensity = 0.62
	env.glow_strength = 1.0
	env.glow_bloom = 0.03
	for i in 7:
		env.set_glow_level(i, [0.0, 0.7, 1.0, 0.8, 0.55, 0.35, 0.0][i])
	env.glow_hdr_threshold = 0.95
	env.glow_blend_mode = Environment.GLOW_BLEND_MODE_ADDITIVE
	env.adjustment_enabled = true
	env.adjustment_contrast = 1.05
	env.adjustment_saturation = 1.06
	env.adjustment_color_correction = lut()
	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)
	ay = DirectionalLight3D.new()
	ay.light_color = Color(0.55, 0.68, 1.0)
	ay.light_energy = 0.5
	add_child(ay)
	ay.look_at_from_position(Vector3(20, 34, -38), Vector3.ZERO)
	ay.shadow_enabled = true
	ay.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL
	ay.directional_shadow_max_distance = 30.0
	ay.shadow_blur = 1.4
	for i in 2: # en yakın iki sokak lambası gerçek gölge düşürür
		var l := SpotLight3D.new()
		l.spot_range = 13.0
		l.spot_angle = 62.0
		l.spot_attenuation = 0.9
		l.spot_angle_attenuation = 0.7
		l.light_energy = 0.0
		l.shadow_enabled = true
		l.shadow_blur = 1.6
		l.shadow_bias = 0.04
		l.shadow_normal_bias = 1.2
		l.rotation.x = -PI / 2
		add_child(l)
		lam.append([l, -1])
	yollar()
	buhar()
	for f in ResourceLoader.list_directory("res://assets/bake"):
		if not f.begins_with("c_"):
			continue
		var o := MeshInstance3D.new()
		o.mesh = load("res://assets/bake/" + f)
		o.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(o)
		if "_h" in f:
			o.visibility_range_end = 210.0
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
				cm.height = 4.7
				cm.cap_top = false
				cm.cap_bottom = false
				cm.radial_segments = 14
				cm.rings = 1
				var h := coklu(cm, hc[k].size(), huzme(0, Color.WHITE), true, 2)
				h.visibility_range_end = 110.0
				i = 0
				for p in hc[k]:
					h.multimesh.set_instance_transform(i, Transform3D(Basis.IDENTITY, Vector3(p[0], 2.4, p[2])))
					h.multimesh.set_instance_custom_data(i, lamba_renk(p[0], p[2]))
					i += 1
	var pm := PlaneMesh.new()
	pm.size = Vector2(1500, 1500)
	zemin = ShaderMaterial.new()
	zemin.shader = load("res://shaders/zemin.gdshader")
	zemin.set_shader_parameter("su", load("res://assets/gen/water.png"))
	zemin.set_shader_parameter("alb", load("res://assets/tex/kaldirim_d.png"))
	zemin.set_shader_parameter("nor", load("res://assets/tex/kaldirim_n.png"))
	zemin.set_shader_parameter("ruf", load("res://assets/tex/kaldirim_r.png"))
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
	# trafik: Blender arabaları spline şeritlerde
	ucak = coklu(load("res://assets/bake/p_araba_uzak.res"), 44).multimesh
	for i in 44:
		uc.append([i % yol.size(), randf() * 900.0, randf_range(9, 21), randf_range(1.0, 1.25), 0.0])
	# halk
	for i in 6:
		var o := coklu(load("res://assets/bake/s_sivil%d.res" % i), 14, null, true)
		o.custom_aabb = AABB(Vector3.ONE * -400, Vector3.ONE * 800)
		halk.append(o.multimesh)
	for i in 54:
		hk.append({"m": i % 6, "v": true, "l": 0.0, "p": 9999.0, "s": 1.0, "k": 0.0, "pos": Vector3(9999, 0, 0), "b": randf_range(0.95, 1.06), "f": randf(), "g": true, "dur": randf() < 0.22, "yon": 0.0})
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
	lamn = q
	zemin.set_shader_parameter("golge_var", 1.0 if q else 0.0)
	RenderingServer.global_shader_parameter_set("g_detay", 1.0 if q else 0.0)
	for p in parcacik:
		p.amount_ratio = [0.35, 0.7, 1.0][q]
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
		var c: Curve3D = yol[q[0]]
		var L := c.get_baked_length()
		q[1] = fmod(q[1] + q[2] * dt, L)
		var a0 := c.sample_baked(q[1], true)
		var a1 := c.sample_baked(fmod(q[1] + 2.5, L), true)
		var a2 := c.sample_baked(fmod(q[1] + 6.0, L), true)
		var y1 := (a1 - a0).normalized()
		var kiv := y1.cross((a2 - a1).normalized()).y # virajda yatış
		q[4] = lerpf(q[4], kiv * 1.3, minf(1, dt * 4))
		ucak.set_instance_transform(i, Transform3D((Basis.looking_at(-y1, Vector3.UP).rotated(y1, -q[4])).scaled(Vector3.ONE * q[3]), a0 + Vector3(0, sin(t * 1.3 + i) * 0.15, 0)))
	var say := [0, 0, 0, 0, 0, 0]
	for i in hk.size():
		var h: Dictionary = hk[i]
		h.k = maxf(0, h.k - dt)
		var hz: float = 2.0 if h.k > 0 else 0.0 if h.dur else 1.0
		h.p += h.s * dt * [0.0, 1.0, 1.0][int(hz)] * (3.4 if h.k > 0 else 1.0)
		h.pos = Vector3(h.l if h.v else h.p, 0, h.p if h.v else h.l)
		if (i + sira) % 6 == 0:
			if Vector2(h.pos.x - p.x, h.pos.z - p.z).length() > 75.0:
				# oyuncunun çevresinde, köşe başlarında yeniden belirir
				h.v = randf() < 0.5
				h.l = clampf(roundf(((p.x if h.v else p.z) + randf_range(-50, 50)) / 40.0), -5, 5) * 40 + (4.7 if randf() < 0.5 else -4.7) + randf_range(-0.7, 0.7)
				h.p = clampf((p.z if h.v else p.x) + (randf_range(26, 70) if randf() < 0.5 or sira < 60 else -randf_range(26, 70)), -230, 230)
				if sira < 12:
					h.p = (p.z if h.v else p.x) + randf_range(-70, 70)
				h.s = (1.0 if randf() < 0.5 else -1.0) * randf_range(0.8, 1.6)
				h.yon = randf() * TAU
				h.pos = Vector3(h.l if h.v else h.p, 0, h.p if h.v else h.l)
			h.g = suda(h.pos) or Vector2(h.pos.x - 120, h.pos.z + 120).length() < 40 or bosalt > 0
		if h.g or (-b.z).dot(h.pos - p) < -4.0 or say[h.m] > 13:
			continue
		var y := PI if h.s < 0 else 0.0
		if not h.v:
			y += PI / 2
		if h.dur and h.k <= 0:
			y = h.yon
		halk[h.m].set_instance_transform(say[h.m], Transform3D(Basis(Vector3.UP, y).scaled(Vector3.ONE * h.b), h.pos))
		halk[h.m].set_instance_custom_data(say[h.m], Color(h.f, hz, 0, 0))
		say[h.m] += 1
	for i in 6:
		halk[i].visible_instance_count = say[i]
	bosalt = maxf(0.0, bosalt - dt)
	sira += 1
	for i in tekne.size():
		var q: Array = tekne[i]
		q[1] += q[2] * dt * 3
		if absf(q[1]) > 232:
			q[1] *= -0.99
		(q[0] as Node3D).position = Vector3(bogaz(q[1]) + q[2] * 11, sin(t + i) * 0.1 - 0.1, q[1])
		(q[0] as Node3D).rotation = Vector3(sin(t * 0.8 + i) * 0.03, atan2(30.0 / 70 * cos(q[1] / 70), 1) + (PI if q[2] < 0 else 0.0), sin(t * 1.1 + i) * 0.04)
# silah sesinden kaçış
func korkut(p: Vector3) -> void:
	for h in hk:
		if h.k <= 0 and h.pos.distance_to(p) < 45:
			h.k = randf_range(4, 8)
			h.dur = false
			var kay: float = h.pos.z - p.z if h.v else h.pos.x - p.x
			h.s = absf(h.s) * (1.0 if kay > 0 else -1.0)

# ---- gölge atan lambalar: ışık kaynağı en yakın direğe yumuşakça geçer
var lam: Array = []
var lamn := 1
func isiklar(p: Vector3, dt: float) -> void:
	var en := [[1e9, -1], [1e9, -1]]
	var D: Array = K.props.street_lamp_01
	for i in D.size():
		var d := Vector2(D[i][0] - p.x, D[i][2] - p.z).length()
		if d < en[0][0]:
			en[1] = en[0]
			en[0] = [d, i]
		elif d < en[1][0]:
			en[1] = [d, i]
	for k in 2:
		var l: SpotLight3D = lam[k][0]
		var ist: int = lam[k][1]
		var var_: bool = ist >= 0 and (ist == en[0][1] or ist == en[1][1])
		if not var_:
			l.light_energy = move_toward(l.light_energy, 0.0, dt * 14)
			if l.light_energy <= 0.01:
				for q in en:
					if q[1] >= 0 and q[1] != lam[1 - k][1]:
						lam[k][1] = q[1]
						l.position = Vector3(D[q[1]][0], 4.75, D[q[1]][2])
						l.light_color = lamba_renk(D[q[1]][0], D[q[1]][2]).lerp(Color.WHITE, 0.25)
						break
		else:
			l.light_energy = move_toward(l.light_energy, 5.5 * (0.93 + 0.07 * sin(t * 23.0 + k)), dt * 14)
		l.visible = k < lamn
# ---- spline yollar
var yol: Array[Curve3D] = []
var menu_yol := Curve3D.new()
var menu_bak := Curve3D.new()
func yollar() -> void:
	for q in [[-200, -80, -160, 120, 19.0], [-160, 160, -200, 200, 34.0], [80, 200, -40, 160, 23.0], [-120, 200, -80, 40, 41.0], [-200, 120, 0, 200, 28.0], [40, 160, -200, -40, 47.0]]:
		for ters in [false, true]:
			var c := Curve3D.new()
			var r := 9.0
			var ko := 2.4 if ters else -2.4
			var x0: float = q[0] - ko
			var x1: float = q[1] + ko
			var z0: float = q[2] - ko
			var z1: float = q[3] + ko
			var y: float = q[4] + (5.0 if ters else 0.0)
			var m := r * 0.5523
			var N := [[Vector3(x0 + r, y, z0), Vector3(-m, 0, 0), Vector3.ZERO], [Vector3(x1 - r, y + 3, z0), Vector3.ZERO, Vector3(m, 0, 0)], [Vector3(x1, y + 3, z0 + r), Vector3(0, 0, -m), Vector3.ZERO], [Vector3(x1, y, z1 - r), Vector3.ZERO, Vector3(0, 0, m)], [Vector3(x1 - r, y, z1), Vector3(m, 0, 0), Vector3.ZERO], [Vector3(x0 + r, y - 2, z1), Vector3.ZERO, Vector3(-m, 0, 0)], [Vector3(x0, y - 2, z1 - r), Vector3(0, 0, m), Vector3.ZERO], [Vector3(x0, y, z0 + r), Vector3.ZERO, Vector3(0, 0, -m)], [Vector3(x0 + r, y, z0), Vector3(-m, 0, 0), Vector3.ZERO]]
			if ters:
				N.reverse()
			for n in N:
				c.add_point(n[0], n[2] if ters else n[1], n[1] if ters else n[2])
			c.bake_interval = 1.0
			yol.append(c)
	for q in [[68.0, -6.0, 4.0], [30.0, 5.0, 6.5], [-10.0, -4.0, 4.2], [-60.0, 6.0, 9.0], [-110.0, 0.0, 5.0]]:
		menu_yol.add_point(Vector3(bogaz(q[0]) + q[1], q[2], q[0]), Vector3(0, 0, 14), Vector3(0, 0, -14))
		menu_bak.add_point(Vector3(bogaz(q[0] - 75) + 14 - q[1], 14, q[0] - 85), Vector3(0, 0, 14), Vector3(0, 0, -14))
# ---- GPU parçacıkları: mazgal buharı, tabela kıvılcımı, havada süzülen toz
var parcacik: Array[GPUParticles3D] = []
var buh: Array[GPUParticles3D] = []
func _pm(n: int, om: float, kutu: Vector3, hiz: Vector2, yc: Vector3, bo: Vector2, renk: Gradient, mal: Material, boy: Vector2) -> GPUParticles3D:
	var g := GPUParticles3D.new()
	var m := ParticleProcessMaterial.new()
	m.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
	m.emission_box_extents = kutu
	m.direction = Vector3.UP
	m.spread = 18.0
	m.initial_velocity_min = hiz.x
	m.initial_velocity_max = hiz.y
	m.gravity = yc
	m.scale_min = bo.x
	m.scale_max = bo.y
	m.angle_min = -180
	m.angle_max = 180
	var gt := GradientTexture1D.new()
	gt.gradient = renk
	m.color_ramp = gt
	g.process_material = m
	var q := QuadMesh.new()
	q.size = boy
	q.material = mal
	g.draw_pass_1 = q
	g.amount = n
	g.lifetime = om
	g.preprocess = om
	g.layers = 2
	g.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	g.visibility_aabb = AABB(-kutu - Vector3.ONE * 6, kutu * 2 + Vector3.ONE * 12)
	add_child(g)
	parcacik.append(g)
	return g
func _grad(l: Array) -> Gradient:
	var g := Gradient.new()
	g.offsets = PackedFloat32Array(l.map(func(q: Array) -> float: return q[0]))
	g.colors = PackedColorArray(l.map(func(q: Array) -> Color: return q[1]))
	return g
var toz: GPUParticles3D
var kivil: GPUParticles3D
func buhar() -> void:
	var sm := ShaderMaterial.new()
	sm.shader = load("res://shaders/buhar.gdshader")
	for i in 4:
		var b := _pm(16, 3.4, Vector3(0.35, 0.02, 0.35), Vector2(0.7, 1.3), Vector3(0.25, 0.12, 0.1), Vector2(0.9, 1.7), _grad([[0.0, Color(1, 1, 1, 0)], [0.15, Color(1, 1, 1, 0.55)], [1.0, Color(1, 1, 1, 0)]]), sm, Vector2(1.5, 1.5))
		(b.process_material as ParticleProcessMaterial).scale_curve = _buyu()
		b.position = Vector3(9999, 0, 0)
		buh.append(b)
	var tm := StandardMaterial3D.new()
	tm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	tm.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	tm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	tm.vertex_color_use_as_albedo = true
	tm.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	tm.billboard_keep_scale = true
	toz = _pm(70, 7.0, Vector3(14, 4, 14), Vector2(0.05, 0.3), Vector3(0.05, 0.02, 0.04), Vector2(0.5, 1.4), _grad([[0.0, Color(1.2, 0.5, 0.3, 0)], [0.3, Color(1.6, 0.6, 0.35, 0.9)], [0.7, Color(0.5, 0.7, 1.6, 0.8)], [1.0, Color(0.4, 0.5, 1.2, 0)]]), tm, Vector2(0.022, 0.022))
	kivil = _pm(26, 0.9, Vector3(0.15, 0.05, 0.15), Vector2(1.0, 3.2), Vector3(0, -9.8, 0), Vector2(0.6, 1.3), _grad([[0.0, Color(6, 4, 2, 1)], [0.6, Color(5, 1.6, 0.4, 1)], [1.0, Color(1, 0.2, 0.05, 0)]]), tm, Vector2(0.028, 0.028))
	(kivil.process_material as ParticleProcessMaterial).spread = 80.0
	kivil.explosiveness = 0.85
	kivil.preprocess = 0.0
	kivil.position = Vector3(9999, 0, 0)
func _buyu() -> CurveTexture:
	var c := Curve.new()
	c.add_point(Vector2(0, 0.3))
	c.add_point(Vector2(1, 1.0))
	var x := CurveTexture.new()
	x.curve = c
	return x
var bz := 0.0
func parcaciklar(p: Vector3, dt: float) -> void:
	toz.position = p + Vector3(0, 3, 0)
	bz -= dt
	if bz > 0:
		return
	bz = 0.8
	for i in 4: # mazgallar kaldırım döşemesindeki sabit noktalarda: 40 m'lik ızgarada köşe başları
		var gx := floorf(p.x / 40.0) * 40.0 + (0.0 if i % 2 == 0 else 40.0)
		var gz := floorf(p.z / 40.0) * 40.0 + (0.0 if i < 2 else 40.0)
		var h := absf(sin(gx * 12.9 + gz * 78.2)) * 43.0
		var y := Vector3(gx + (3.0 if fmod(h, 2.0) < 1.0 else -3.0), 0.03, gz + fmod(h * 7.0, 20.0) - 10.0)
		if suda(y):
			y.y = -90.0
		if buh[i].position.distance_to(y) > 0.1:
			buh[i].position = y
			buh[i].restart()
	if kivil.position.distance_to(p) > 45 or randf() < 0.12:
		var D: Array = K.props.street_lamp_01
		for d in 30:
			var q: Array = D.pick_random()
			if Vector2(q[0] - p.x, q[2] - p.z).length() < 30:
				kivil.position = Vector3(q[0], 4.8, q[2])
				kivil.restart()
				break
# ---- renk derecelendirme: 3B LUT (gölgeler lacivert-turkuaz, ortalar magenta, parlaklar sıcak)
func lut() -> ImageTexture3D:
	var n := 24
	var im: Array[Image] = []
	for b in n:
		var g := Image.create(n, n, false, Image.FORMAT_RGB8)
		for y in n:
			for x in n:
				var c := Vector3(x, y, b) / (n - 1.0)
				var l := c.dot(Vector3(0.2126, 0.7152, 0.0722))
				var go := pow(1.0 - l, 3.0)
				var pa := smoothstep(0.45, 1.0, l)
				c += Vector3(-0.012, 0.010, 0.030) * go * (0.3 + l * 6.0) + Vector3(0.030, 0.010, -0.030) * pa + Vector3(0.018, -0.010, 0.012) * (1.0 - go) * (1.0 - pa)
				for k in 3:
					var v := clampf(c[k], 0, 1)
					c[k] = lerpf(v, v * v * (3.0 - 2.0 * v), 0.30) # yumuşak S eğrisi
				var d := c.dot(Vector3(0.2126, 0.7152, 0.0722))
				c = Vector3(d, d, d).lerp(c, 1.0 + 0.10 * (1.0 - absf(d - 0.4)))
				g.set_pixel(x, y, Color(clampf(c.x, 0, 1), clampf(c.y, 0, 1), clampf(c.z, 0, 1)))
		im.append(g)
	var tx := ImageTexture3D.new()
	tx.create(Image.FORMAT_RGB8, n, n, n, false, im)
	return tx
