extends Node3D
# Derin Boğaz – ana döngü: oyuncu, kamera, dövüş, görevler, kayıt
const EV := Vector3(-34, 0, 14)
const YOL := "user://kayit.json"
var W := Dunya.new()
var S := Ses.new()
var H := Arayuz.new()
var kam := Camera3D.new()
var K := {}
var mod := "menu"
var t := 0.0
var basladi := false
var hazir := false
var P := EV
var hizv := Vector3.ZERO
var dy := 0.0
var yaw := 1.3
var pit := -0.08
var hp := 100.0
var sil_ := "tabanca"
var mermi_ := {}
var dolt := 0.0
var tepk := Vector2.ZERO
var acilma := 0.0
var yavas := 0.0
var yavk := 1.0
var jeton := 0
var seri := 0
var serit := 0.0
var kn := EV
var sayi: Array = []
var yonv: Array = []
var olu: Array = []
var lazm := StandardMaterial3D.new()
var parl: Array = []
var dum: Array = []
var dumm: MultiMesh
var dumi := 0
var delm: MultiMesh
var deli := 0
var holo := {}
var fovz := 0.0
var atilb := 0.0
var atils := 0.0
var atily := Vector3.ZERO
var yankib := 0.0
var ab := 0.0
var guvenli := 9.0
var olmez := 0.0
var yuz := 0.6
var nisan := false
var nis := 0.0
var atesli := false
var kilit: Dusman = null
var yara := 0.0
var sars := 0.0
var kd := 4.0
var isik := 0.0
var havada := false
var adimp := 0.0
var bosta := 0.0
var suruyor := false
var mp := Vector3(-30, 0, 20)
var mh := 0.0
var myaw := 1.2
var mv := Vector3.ZERO
var egim := 0.0
var hk := 1.0
var mira := Insan.new()
var cevat := Insan.new()
var defne := Insan.new()
var motor: MeshInstance3D
var cb := CharacterBody3D.new()
var mb := CharacterBody3D.new()
var omni := OmniLight3D.new()
var dusmanlar: Array = []
var adim := 0
var G := {}
var hed: Variant = null
var kaps: Array = []
var role: Array = []
var kapi: Array = []
var hal: MeshInstance3D
var isin: MeshInstance3D
var aniler: Array = []
var aniyer: Array[Vector3] = []
var dalga := {}
var mer: Array = []
var merm: MultiMesh
var iz: Array = []
var izi := 0
var pt: Array = []
var ptm: MultiMesh
var pti := 0
var dar: Array = []
var gez := 6.0
var fps := 0.0
var fpsn := 0
var lk := Vector3.ZERO
var test := ""
func yeni() -> Dictionary:
	return {"g": 0, "kredi": 0, "par": {}, "ani": [], "son": "", "sil": ["tabanca"], "sec": "tabanca", "cevat": "", "s": 2, "kalite": 1, "hassas": 1, "ses": true}
func kaydet() -> void:
	var f := FileAccess.open(YOL, FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify(K))
func sv(k: String) -> int:
	return int(K.par.get(k, 0))
func enhp() -> float:
	return 100.0 + 30 * sv("can")
func atilt() -> float:
	return 2.2 - 0.5 * sv("atil")
func yankit() -> float:
	return 11.0 - 2 * sv("yanki")
func ses_uygula() -> void:
	AudioServer.set_bus_mute(0, not K.ses)
func _ready() -> void:
	K = yeni()
	if FileAccess.file_exists(YOL):
		var j: Variant = JSON.parse_string(FileAccess.get_file_as_string(YOL))
		if j is Dictionary:
			if j.get("s", 0) == 2:
				K.merge(j, true)
			else: # eski hikâyenin kaydı: yalnız ayarlar kalır
				for a in ["kalite", "hassas", "ses"]:
					K[a] = j.get(a, K[a])
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--test="):
			test = a.substr(7)
			K = yeni()
	var yk := CanvasLayer.new()
	yk.layer = 9
	add_child(yk)
	var ar := ColorRect.new()
	ar.color = Color("07191c")
	ar.set_anchors_preset(Control.PRESET_FULL_RECT)
	yk.add_child(ar)
	var yl := Label.new()
	yl.text = "Boğaz uyanıyor"
	yl.set_anchors_preset(Control.PRESET_FULL_RECT)
	yl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	yl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	yl.add_theme_font_override("font", load("res://assets/title.ttf"))
	yl.add_theme_font_size_override("font_size", 44)
	yl.add_theme_color_override("font_color", Color("fff0d8"))
	yk.add_child(yl)
	await get_tree().process_frame
	await get_tree().process_frame
	add_child(S)
	add_child(W)
	W.kur()
	add_child(kam)
	kam.current = true
	kam.far = 900
	kam.near = 0.08
	ses_uygula()
	lazm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	lazm.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	lazm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	lazm.albedo_color = Color(1.5, 0.06, 0.12)
	add_child(mira)
	mira.kur("mira")
	add_child(cevat)
	cevat.kur("cevat")
	cevat.position = Vector3(-36.6, 0, 13)
	cevat.rotation.y = PI / 2
	add_child(defne)
	defne.kur("defne")
	defne.position = Vector3(-38, 0, 34)
	defne.rotation.y = PI / 2
	sil_ = K.sec
	for q in Veri.SILAH:
		mermi_[q] = sarj(q)
	mira.silah_tak(sil_)
	motor = W.parca("bike", W.govde(), self)
	for q in [[cb, 0.42, 0.95], [mb, 0.85, 1.0]]:
		var c := CollisionShape3D.new()
		var s := SphereShape3D.new()
		s.radius = q[1]
		c.shape = s
		q[0].add_child(c)
		q[0].collision_layer = 0
		q[0].collision_mask = 1
		q[0].motion_mode = CharacterBody3D.MOTION_MODE_FLOATING
		add_child(q[0])
		q[0].position.y = 1.0
	for n in [cevat.position, defne.position]:
		var sb := StaticBody3D.new()
		var c := CollisionShape3D.new()
		var s := CylinderShape3D.new()
		s.radius = 0.4
		c.shape = s
		sb.add_child(c)
		add_child(sb)
		sb.position = n + Vector3.UP
	omni.omni_range = 9
	omni.light_color = Color(1, 0.75, 0.5)
	omni.light_energy = 0.6
	add_child(omni)
	for q in W.K.shards:
		aniyer.append(Vector3(q[0], 1.3, q[1]))
		var o := W.parca("capsule", W.govde(Color(0.6, 1, 1)), self, false)
		o.scale = Vector3.ONE * 0.6
		o.position = aniyer[-1]
		o.visibility_range_end = 120
		aniler.append(o)
	for i in 3:
		var o := W.parca("capsule", W.govde(), self)
		o.visible = false
		kaps.append(o)
		var r := W.parca("relay", W.govde(), self)
		r.visible = false
		role.append(r)
	for i in 2:
		var o := MeshInstance3D.new()
		var tm := TorusMesh.new()
		tm.inner_radius = 3.9 - i * 0.0
		tm.outer_radius = 4.2 - i * 0.12
		tm.rings = 48
		o.mesh = tm
		var m := StandardMaterial3D.new()
		m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		m.albedo_color = Color(3, 1.4, 0.4) if i == 0 else Color(0.1, 0.7, 0.6)
		o.material_override = m
		var k := Node3D.new()
		k.add_child(o)
		o.rotation.x = PI / 2
		add_child(k)
		k.visible = false
		kapi.append(k)
	hal = MeshInstance3D.new()
	var ht := TorusMesh.new()
	ht.inner_radius = 0.96
	ht.outer_radius = 1.0
	ht.rings = 64
	hal.mesh = ht
	hal.material_override = (kapi[0].get_child(0) as MeshInstance3D).material_override
	add_child(hal)
	isin = MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = 0.9
	cm.bottom_radius = 0.9
	cm.height = 60
	cm.cap_top = false
	cm.cap_bottom = false
	isin.mesh = cm
	isin.material_override = W.huzme(1, Color(1, 0.5, 0.18))
	isin.layers = 2
	isin.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(isin)
	for i in 3:
		var o := MeshInstance3D.new()
		o.mesh = ht
		var m := StandardMaterial3D.new()
		m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		m.albedo_color = Color(4, 0.7, 0.3)
		o.material_override = m
		o.visible = false
		add_child(o)
		dar.append({"o": o, "r": 0.0, "k": false})
	var um := StandardMaterial3D.new()
	um.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	um.albedo_color = Color(3.6, 0.9, 0.3)
	var sm := BoxMesh.new()
	sm.size = Vector3(0.045, 0.045, 1.5)
	merm = W.coklu(sm, 90, um).multimesh
	for i in 90:
		mer.append([0.0, Vector3.ZERO, Vector3.ZERO, 0.0, Vector3.ZERO, false])
		merm.set_instance_transform(i, Transform3D(Basis(), Vector3(0, -50, 0)))
	# namlu parlaması, duman ve mermi izleri
	var ps := ShaderMaterial.new()
	ps.shader = load("res://shaders/parlama.gdshader")
	var qm := ArrayMesh.new()
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for e in [[Vector3(1, 0, 0), Vector3(0, 1, 0), 0.0], [Vector3(1, 0, 0), Vector3(0, 0, 1), 1.0], [Vector3(0, 1, 0), Vector3(0, 0, 1), 1.0]]:
		for u in [Vector2(0, 0), Vector2(1, 0), Vector2(1, 1), Vector2(0, 0), Vector2(1, 1), Vector2(0, 1)]:
			st.set_uv(u)
			st.set_uv2(Vector2(e[2], 0))
			st.add_vertex(e[0] * (u.x - 0.5) * (0.5 if e[2] < 0.5 else 0.26) + e[1] * ((u.y - 0.5) * 0.5 if e[2] < 0.5 else u.y * 0.75))
	st.commit(qm)
	for i in 8:
		var o := MeshInstance3D.new()
		o.mesh = qm
		o.material_override = ps
		o.visible = false
		o.layers = 2
		o.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(o)
		parl.append([o, 0.0])
	var qd := QuadMesh.new()
	var dmt := ShaderMaterial.new()
	dmt.shader = load("res://shaders/duman.gdshader")
	var dmi := W.coklu(qd, 70, dmt, true, 2)
	dmi.custom_aabb = AABB(Vector3.ONE * -300, Vector3.ONE * 600)
	dumm = dmi.multimesh
	for i in 70:
		dum.append([0.0, 1.0, Vector3.ZERO, Vector3.ZERO, 0.3, 1.0, Color.WHITE])
		dumm.set_instance_transform(i, Transform3D(Basis(), Vector3(0, -50, 0)))
	var dlt := ShaderMaterial.new()
	dlt.shader = load("res://shaders/delik.gdshader")
	var dli := W.coklu(qd, 80, dlt, true, 2)
	dli.custom_aabb = AABB(Vector3.ONE * -300, Vector3.ONE * 600)
	delm = dli.multimesh
	for i in 80:
		delm.set_instance_transform(i, Transform3D(Basis(), Vector3(0, -50, 0)))
	var pm := StandardMaterial3D.new()
	pm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	pm.vertex_color_use_as_albedo = true
	var bm := BoxMesh.new()
	bm.size = Vector3.ONE
	var pmi := MultiMeshInstance3D.new()
	ptm = MultiMesh.new()
	ptm.transform_format = MultiMesh.TRANSFORM_3D
	ptm.use_colors = true
	ptm.mesh = bm
	ptm.instance_count = 240
	pmi.multimesh = ptm
	pmi.material_override = pm
	pmi.layers = 2
	pmi.custom_aabb = AABB(Vector3.ONE * -300, Vector3.ONE * 600)
	pmi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(pmi)
	for i in 240:
		pt.append([0.0, Vector3.ZERO, Vector3.ZERO, 0.1, 1.0, 9.0])
		ptm.set_instance_transform(i, Transform3D(Basis(), Vector3(0, -50, 0)))
	for i in 14:
		var o := MeshInstance3D.new()
		var c := CylinderMesh.new()
		c.top_radius = 0.016
		c.bottom_radius = 0.016
		c.height = 1
		c.radial_segments = 5
		o.mesh = c
		var m := StandardMaterial3D.new()
		m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		m.albedo_color = Color(0.6, 4, 3.4)
		o.material_override = m
		o.visible = false
		o.top_level = true
		add_child(o)
		iz.append([o, 0.0, m, 9.0])
	add_child(H)
	H.kur(self)
	W.kalite(int(K.kalite))
	get_window().size_changed.connect(func() -> void: W.kalite(int(K.kalite)))
	hazir = true
	H.ana()
	for i in 4:
		await get_tree().process_frame
	yk.queue_free()
	if test != "":
		var tt: Node = load("res://tools/test.gd").new()
		add_child(tt)
		tt.kos(self, test)
func _notification(w: int) -> void:
	if w == NOTIFICATION_WM_GO_BACK_REQUEST and hazir:
		if mod == "oyun":
			H.duraklat()
		elif mod == "panel" and basladi:
			H.kapat()
		elif mod == "menu":
			get_tree().quit()
	if w == NOTIFICATION_APPLICATION_PAUSED and hazir:
		kaydet()
		if mod == "oyun":
			H.duraklat()
func basla() -> void:
	H.temizle()
	mod = "oyun"
	if not basladi:
		basladi = true
		hp = enhp()
		P = EV
		adim = 0
		baslat()
func sifirla() -> void:
	var y := yeni()
	for k in ["kalite", "hassas", "ses"]:
		y[k] = K[k]
	K = y
	kaydet()
	basladi = false
	suruyor = false
	silah_sec("tabanca")
	for e in dusmanlar.duplicate():
		sil(e)
	mp = Vector3(-30, 0, 20)
	basla()
# ---- girdi
func bas(k: String) -> void:
	match k:
		"ates":
			atesli = true
			if suruyor and absf(mh) < 1.0:
				bin()
		"nisan":
			nisan = not nisan
		"silah":
			var l: Array = K.sil
			silah_sec(l[(l.find(sil_) + 1) % l.size()])
			S.cal("doldur", -6, 1.4)
		"doldur":
			doldur()
		"zipla":
			if P.y < 0.02 and not suruyor:
				dy = 7.4
				S.cal("zipla")
		"atil":
			if not suruyor and atilb <= 0:
				atilb = atilt()
				atils = 0.22
				olmez = 0.34
				var c := yon()
				atily = (c.normalized() if c.length() > 0.1 else Vector3(sin(yuz), 0, cos(yuz))) * 26
				S.cal("atil")
				titre(20)
				fovz = 7.0
		"yanki":
			if yankib <= 0:
				yanki()
		"motor":
			bin()
		"dur":
			H.duraklat()
		"kullan":
			if H.ist != null:
				S.cal("arayuz", -4)
				var f: Callable = H.ist[1]
				H.ist = null
				f.call()
func kaldir(k: String) -> void:
	if k == "ates":
		atesli = false
func sarj(k: String) -> int:
	return ceili(int(Veri.SILAH[k].get("sarj", 1)) * (1.0 + 0.25 * sv("isi")))
func silah_sec(k: String) -> void:
	sil_ = k
	K.sec = k
	dolt = 0.0
	ab = 0.25
	mira.silah_tak(k)
func silah_ver(k: String) -> void:
	if not k in K.sil:
		K.sil.append(k)
	mermi_[k] = sarj(k)
	silah_sec(k)
	S.cal("gorev", -4)
	H.duyur("Yeni silah: %s\n%s" % [Veri.SILAH[k].ad, Veri.SILAH[k].tur], 4)
func doldur() -> void:
	if dolt <= 0 and int(mermi_[sil_]) < sarj(sil_):
		dolt = float(Veri.SILAH[sil_].dol) * (1.0 - 0.15 * sv("isi"))
		S.cal("doldur", -2, 1.0 if dolt < 1.3 else 0.85)
func bakis(d: Vector2) -> void:
	var h: float = [0.0032, 0.0048, 0.007][int(K.hassas)] * ((0.62 if sil_ != "rayli" else 0.36) if nisan else 1.0) * (0.66 if kilit != null and (atesli or nisan) else 1.0)
	yaw -= d.x * h
	pit = clampf(pit - d.y * h, -1.1, 0.75)
	bosta = 0
func _unhandled_key_input(e: InputEvent) -> void:
	# bilgisayarda deneme için
	if mod == "soz" and e.pressed and e.keycode == KEY_SPACE:
		H.ilerle()
		return
	if mod != "oyun" or e.is_echo():
		return
	var m := {KEY_SPACE: "zipla", KEY_SHIFT: "atil", KEY_Q: "yanki", KEY_F: "motor", KEY_E: "kullan", KEY_ESCAPE: "dur", KEY_CTRL: "ates", KEY_TAB: "silah", KEY_R: "doldur"}
	if m.has(e.keycode):
		if e.pressed:
			bas(m[e.keycode])
		else:
			kaldir(m[e.keycode])
func titre(ms: int) -> void:
	if OS.has_feature("mobile"):
		Input.vibrate_handheld(ms)
func giris() -> Vector2:
	return (H.cub + Vector2(float(Input.is_physical_key_pressed(KEY_D)) - float(Input.is_physical_key_pressed(KEY_A)), float(Input.is_physical_key_pressed(KEY_S)) - float(Input.is_physical_key_pressed(KEY_W)))).limit_length(1)
func yon() -> Vector3:
	var g := giris()
	return Vector3(sin(yaw), 0, cos(yaw)) * -g.y + Vector3(-cos(yaw), 0, sin(yaw)) * g.x
# ---- yardımcılar
func isinla(a: Vector3, b: Vector3) -> Dictionary:
	return get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(a, b, 1))
func gorur(a: Vector3, b: Vector3) -> bool:
	return isinla(a, b).is_empty()
func bos(p: Vector3, r: float) -> bool:
	var q := PhysicsShapeQueryParameters3D.new()
	var s := SphereShape3D.new()
	s.radius = r
	q.shape = s
	q.transform.origin = Vector3(p.x, r + 0.2, p.z)
	q.collision_mask = 1
	return absf(p.x) < 230 and absf(p.z) < 230 and get_world_3d().direct_space_state.intersect_shape(q, 1).is_empty()
func yakin(m: Vector3, a: float, b: float) -> Vector3:
	for i in 40:
		var w := randf() * TAU
		var p := Vector3(m.x, 0, m.z) + Vector3(sin(w), 0, cos(w)) * randf_range(a, b)
		if bos(p, 1.3):
			return p
	return Vector3(m.x, 0, m.z)
func dogur(k: String, p: Vector3, g := false, a := false) -> Dusman:
	var e := Dusman.new()
	add_child(e)
	e.kur(self, k, p.x, p.z, g, a)
	dusmanlar.append(e)
	return e
func sil(e: Dusman) -> void:
	dusmanlar.erase(e)
	if kilit == e:
		kilit = null
	e.queue_free()
func direkler(n: int) -> void:
	var s := randf() * 6
	for i in n:
		var a := i / float(n) * TAU + s
		dogur("pylon", Vector3(120 + sin(a) * 25, 0, -120 + cos(a) * 25), true, true)
func mermi(p: Vector3, y: Vector3, h: float, d: float, k := Vector3.ZERO) -> void:
	for m in mer:
		if m[0] <= 0:
			m[0] = 3.0
			m[1] = p
			m[2] = y.normalized() * h
			m[3] = d
			m[4] = k
			m[5] = false
			return
# uzaklığa göre kısılan ses
func ses3(n: String, p: Vector3, db := 0.0, perde := 1.0) -> void:
	S.cal(n, db - p.distance_to(P) * 0.38, perde)
func cizgi(o: Node3D, a: Vector3, b: Vector3) -> void:
	var d := b - a
	if d.length() < 0.01:
		return
	var y := d.normalized()
	var x := y.cross(Vector3(0.01, 1, 0.02)).normalized()
	o.global_transform = Transform3D(Basis(x, d, x.cross(y)), (a + b) / 2)
func iz_ciz(a: Vector3, b: Vector3, c: Color, kal := 1.0) -> void:
	var q: Array = iz[izi]
	izi = (izi + 1) % iz.size()
	q[1] = minf(1.0, 0.55 + kal * 0.2)
	q[3] = 9.0 / kal
	q[0].visible = true
	q[2].albedo_color = c
	cizgi(q[0], a, b)
	q[0].global_transform.basis = q[0].global_transform.basis * Basis.from_scale(Vector3(kal, 1, kal))
func parla(p: Vector3, y: Vector3, b: float) -> void:
	for q in parl:
		if q[1] <= 0:
			q[1] = 0.05
			q[0].visible = true
			q[0].global_transform = Transform3D(Basis.looking_at(-y, Vector3.UP if absf(y.y) < 0.95 else Vector3.RIGHT).rotated(y, randf() * TAU).scaled(Vector3.ONE * b * randf_range(0.8, 1.25)), p)
			break
	if isik < 0.7:
		isik = 0.9 * b
		omni.position = p
func duman(p: Vector3, v: Vector3, b: float, s: float, c: Color) -> void:
	var q: Array = dum[dumi]
	dumi = (dumi + 1) % 70
	q[0] = s
	q[1] = s
	q[2] = p
	q[3] = v
	q[4] = b
	q[5] = randf() * TAU
	q[6] = c
func delik(p: Vector3, nn: Vector3, b: float, kan := false) -> void:
	var x := nn.cross(Vector3(0.3, 1, 0.2)).normalized().rotated(nn, randf() * TAU)
	delm.set_instance_transform(deli, Transform3D(Basis(x, nn.cross(x), nn).scaled(Vector3.ONE * b), p + nn * (0.012 + deli * 0.0002)))
	delm.set_instance_custom_data(deli, Color(1.0 if kan else 0.0, randf(), fmod(Time.get_ticks_msec() / 1000.0, 3600.0), 0))
	deli = (deli + 1) % 80
func kovan(p: Vector3, y: Vector3) -> void:
	var q: Array = pt[pti]
	q[0] = 1.1
	q[4] = 1.1
	q[1] = p
	q[2] = y.cross(Vector3.UP).normalized() * randf_range(1.6, 2.6) + Vector3(0, randf_range(1.6, 2.4), 0)
	q[3] = 0.034
	q[5] = 9.8
	ptm.set_instance_color(pti, Color(1.6, 0.95, 0.3))
	pti = (pti + 1) % 240
func darbe(p: Vector3) -> void:
	S.cal("darbe")
	sars = 0.3
	for d in dar:
		if not d.o.visible:
			d.o.visible = true
			d.r = 2.0
			d.k = true
			d.o.position = Vector3(p.x, 0.5, p.z)
			return
func sac(p: Vector3, n: int, c: Color, h: float, b := 0.08, s := 0.6, g := 9.0) -> void:
	for i in n:
		var q: Array = pt[pti]
		q[0] = s * randf_range(0.5, 1.5)
		q[4] = q[0]
		q[1] = p
		q[2] = Vector3(randf() - 0.5, randf() - 0.3, randf() - 0.5).normalized() * h * randf_range(0.3, 1.3)
		q[3] = b * randf_range(0.5, 1.5)
		q[5] = g
		ptm.set_instance_color(pti, c)
		pti = (pti + 1) % 240
const MERC := Color(4, 0.7, 0.35)
const SUY := Color(0.3, 3, 2.5)
const KEHR := Color(4, 1.9, 0.6)
const DAM := Color(0.25, 0.42, 0.42)
# ---- dövüş
func canver(d: float, kim := Vector3.INF) -> void:
	if olmez > 0 or mod != "oyun":
		return
	hp -= d
	guvenli = 0
	yara = minf(1, yara + 0.08 + d * 0.012)
	sars = maxf(sars, 0.12 + d * 0.008)
	if kim != Vector3.INF:
		yonv.append([kim, 1.2])
	mira.sarsil += Vector2(randf_range(-0.3, 0.3), -0.25)
	S.cal("yara", -4 if d < 9 else 0)
	titre(20 + int(d))
	if hp <= 0:
		var l := int(K.kredi * 0.1)
		K.kredi -= l
		kaydet()
		suruyor = false
		yavas = 0.0
		H.panel("Mira düştü", "%sBulunduğun adım baştan başlayacak." % ("%d kredi suya gitti. " % l if l else ""), [["Ayağa kalk", dirilt]])
func dirilt() -> void:
	H.temizle()
	mod = "oyun"
	hp = enhp()
	yara = 0
	dy = 0
	for m in mer:
		m[0] = 0.0
	for e in dusmanlar.duplicate():
		sil(e)
	jeton = 0
	yonv.clear()
	nisan = false
	for q in Veri.SILAH:
		mermi_[q] = sarj(q)
	P = kn
	mp = P + Vector3(3, 0, 3)
	baslat()
func hasar(e: Dusman, d: float, p: Vector3, y := Vector3.ZERO, kafa := false, it := 3.0) -> void:
	H.isabet = 1.0
	H.isabet_tur = 1 if kafa else 0
	e.acik = true
	if e.kalkan:
		sac(p, 5, SUY, 4)
		S.cal("kalkan", -4)
		return
	if kafa:
		d *= 2.4 if e.tur != "yavuz" else 1.6
	e.hp -= d
	e.vuruldu(y, kafa, clampf(d / 25.0, 0.4, 1.6))
	if sayi.size() < 14:
		sayi.append([p + Vector3(randf_range(-0.2, 0.2), 0.2, 0), str(roundi(d)), 1 if kafa else 0, 0.7])
	if e.ins:
		sac(p, 5, Color(0.55, 0.02, 0.03), 3.2, 0.035, 0.5)
		duman(p, y * 1.2 + Vector3(0, 0.3, 0), 0.32, 0.35, Color(0.42, 0.02, 0.03, 0.75))
		if e.tur == "agir":
			sac(p, 3, KEHR, 5, 0.03, 0.3)
		S.cal("kafa" if kafa else "etli", -1 if kafa else -3)
	else:
		sac(p, 6, KEHR, 5, 0.035, 0.35)
		S.cal("isabet", -3)
	if e.hp > 0:
		return
	oldur(e, p, y, kafa, it)
func oldur(e: Dusman, p: Vector3, y: Vector3, kafa: bool, it: float) -> void:
	e.canli = false
	H.isabet_tur = 2
	S.cal("olum", 0)
	titre(30)
	K.kredi += int(e.d.cr) + (10 if kafa else 0)
	seri = seri + 1 if serit > 0 else 1
	serit = 3.5
	if e.d.cr:
		H.olay(("Kafadan" if kafa else {"asker": "Asker indi", "kasap": "Kasap indi", "nisanci": "Nişancı indi", "agir": "Ağır birlik indi", "drone": "Dron düştü"}.get(e.tur, "İndi")) + (["", "", "  İkili!", "  Üçlü!", "  Dörtlü!"][mini(seri, 4)] if seri < 5 else "  Katliam!"), int(e.d.cr) + (10 if kafa else 0), kafa)
	var dir := e.tur == "pylon"
	if e.ins:
		e.ins.ozel("vurus", 0.0)
		e.ins.dusur((y + Vector3(0, 0.12, 0)) * it * (0.6 if e.tur == "agir" else 1.0), p, e.v, isinla)
		if e.lazer:
			e.lazer.visible = false
		var q := e.ins.global_transform
		e.ins.reparent(self)
		e.ins.global_transform = q
		olu.append([e.ins, 0.0, false])
		if olu.size() > 8:
			olu.pop_front()[0].queue_free()
	else:
		patla(e.position, 2.2 if e.tur == "boss" else 1.0)
	var kalan := dusmanlar.filter(func(x: Dusman) -> bool: return x != e and x.acik and x.gorev).size()
	if e.gorev and kalan == 0 and e.tur != "drone" and not dir:
		yavas = 1.1
		yavk = 0.22
		fovz = -9.0
	elif kafa:
		yavas = 0.09
		yavk = 0.12
	sil(e)
	if dir and G.has("b") and is_instance_valid(G.b) and not dusmanlar.any(func(x: Dusman) -> bool: return x.tur == "pylon"):
		G.b.kalkan = false
		H.duyur("Kalkan düştü, vur")
func patla(p: Vector3, b := 1.0) -> void:
	S.cal("patlama")
	sac(p, int(30 * b), MERC, 9.0 * b, 0.10, 0.8)
	sac(p, int(12 * b), Color(0.10, 0.11, 0.13), 6 * b, 0.2, 1.1)
	for i in int(7 * b):
		duman(p + Vector3(randf() - 0.5, randf() - 0.3, randf() - 0.5) * b, Vector3(randf() - 0.5, randf() * 0.8, randf() - 0.5) * 2.5 * b, 1.3 * b, randf_range(0.7, 1.4), Color(0.16, 0.14, 0.17, 0.7) if i % 3 else Color(2.6, 1.0, 0.3, 0.8))
	parla(p, Vector3.UP, 5.0 * b)
	sars = maxf(sars, 0.35 * b)
	isik = 2.0
	omni.position = p
func hedef_bul() -> void:
	kilit = null
	var o := kam.global_position
	var f := -kam.global_basis.z
	var en := 0.13 if not nisan else 0.075
	for e in dusmanlar:
		var c: Vector3 = e.orta()
		var d: Vector3 = c - o
		var l := d.length()
		if l > float(Veri.SILAH[sil_].men) or l < 0.5 or not e.acik and l > 45:
			continue
		var a := f.angle_to(d) - atan(e.d.r * 0.6 / l)
		if a < en and gorur(o + d / l * minf(kd, l * 0.5), c - d / l * (e.d.r + 0.1)):
			en = maxf(a, 0)
			kilit = e
func isin_at(o: Vector3, y: Vector3, del: bool) -> Array:
	# ışına değen düşmanlar (yakından uzağa) ve duvar
	var r := isinla(o + y * minf(kd, 0.6), o + y * 160)
	var L: float = o.distance_to(r.position) if r else 160.0
	var l := []
	for e in dusmanlar:
		var z: Dictionary = e.isabet(o, y)
		if z and z.u < (L if not del else L + 0.0) and z.u > kd * 0.5:
			l.append(z)
	l.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return a.u < b.u)
	return [l if del else l.slice(0, 1), r, L]
func ates() -> void:
	var Q: Dictionary = Veri.SILAH[sil_]
	if dolt > 0:
		return
	if int(mermi_[sil_]) <= 0:
		doldur()
		return
	nis = 1.0
	var o := kam.global_position
	var f := -kam.global_basis.z
	# dibindeki düşmana dipçik
	for e in dusmanlar:
		if e.ins and e.position.distance_to(P) < 1.55 and f.dot((e.position - P).normalized()) > 0.3:
			ab = 0.5
			mira.savur = 1.0
			S.cal("yumruk")
			sars = 0.14
			titre(40)
			hasar(e, 55.0 * (1 + 0.15 * sv("guc")), e.orta(), Vector3(f.x, 0.1, f.z).normalized(), false, 5.0)
			if is_instance_valid(e) and not e.tur in ["agir", "yavuz"]:
				e.sersem = 0.7
				e.itme += Vector3(f.x, 0, f.z) * 5
			return
	ab = Q.hiz
	mermi_[sil_] = int(mermi_[sil_]) - 1
	var nz: Vector3 = mira.namlu()
	var yf := f
	if kilit and not isin_at(o, f, false)[0]:
		yf = f.slerp((kilit.orta() + Vector3(0, 0.05, 0) - o).normalized(), 1.0) # küçük nişan yardımı
	var sa := (float(Q.sac) + acilma * 0.022) * (0.45 if nisan else 1.0)
	for i in int(Q.n):
		var y := (yf + (kam.global_basis.x * randfn(0, 1) + kam.global_basis.y * randfn(0, 1)) * sa * 0.6).normalized()
		var z := isin_at(o, y, Q.get("del", false))
		var son: Vector3 = o + y * minf(z[2], 90.0)
		if z[0] and not Q.get("del", false):
			son = o + y * z[0][0].u
		for h in z[0]:
			if is_instance_valid(h.e) and h.e.canli:
				var ha: float = Q.has * (1 + 0.15 * sv("guc")) * (clampf(1.35 - h.u / Q.men, 0.35, 1.0))
				hasar(h.e, ha, o + y * h.u, y, h.kafa, Q.it)
		if z[1] and (not z[0] or Q.get("del", false)):
			var c: Vector3 = z[1].position
			var nn: Vector3 = z[1].normal
			delik(c, nn, randf_range(0.10, 0.16) * (2.0 if sil_ == "rayli" else 1.0))
			if i < 4:
				sac(c + nn * 0.05, 4, KEHR, 4, 0.025, 0.3)
				duman(c + nn * 0.1, nn * 1.1, 0.35, 0.5, Color(0.30, 0.30, 0.34, 0.45))
			if randf() < 0.3:
				S.cal("sekme", -9)
		if i < 5:
			iz_ciz(nz, son, Color(1.4, 0.5, 3.2) if sil_ == "rayli" else Color(3.2, 1.6, 0.6), 3.0 if sil_ == "rayli" else 1.0)
	parla(nz, f, {"tabanca": 0.8, "tufek": 1.0, "pompali": 1.9, "rayli": 2.0}[sil_])
	duman(nz, f * 1.5 + Vector3(0, 0.4, 0), 0.16, 0.4, Color(0.5, 0.5, 0.55, 0.28))
	if sil_ != "rayli":
		kovan(mira.silah.global_position + Vector3(0, 0.06, 0), f)
	S.cal(Q.ses, 1)
	mira.tep = 1.0
	var tk: float = Q.tepme * (0.7 if nisan else 1.0)
	tepk += Vector2(randf_range(-0.35, 0.35), 1.0) * tk * 0.018
	pit = minf(0.75, pit + tk * 0.0035)
	acilma = minf(1.0, acilma + 0.10 * Q.tepme + 0.04)
	sars = maxf(sars, 0.035 * tk)
	titre(int(8 + tk * 9))
	isik = 1.2
	omni.position = nz + f * 0.4
	if int(mermi_[sil_]) <= 0:
		doldur()
	W.korkut(P)
func yanki() -> void:
	yankib = yankit()
	S.cal("yanki")
	titre(60)
	var m := 13.0 + 3 * sv("yanki")
	dalga = {"p": P, "r": 0.0, "m": m}
	sars = 0.15
	for e in dusmanlar.duplicate():
		if e.position.distance_to(P) < m + e.d.r:
			if not e.tur in ["boss", "pylon"]:
				e.sersem = 2.2 if e.tur != "yavuz" else 0.7
			var yy: Vector3 = e.position - P
			yy.y = 0
			yy = yy.normalized()
			if e.ins:
				e.itme += yy * 9
			hasar(e, 40 + 15 * sv("yanki"), e.orta(), (yy + Vector3(0, 0.45, 0)).normalized(), false, 8.0)
	for b in mer:
		if b[0] > 0 and b[1].distance_to(P) < m:
			b[0] = 0.0
func bin() -> void:
	S.cal("bin")
	if suruyor:
		suruyor = false
		var y := Vector3(-cos(myaw), 0, sin(myaw)) * 1.3
		P = mp + y if bos(mp + y, 0.4) else mp - y
		return
	if mp.distance_to(P) > 5:
		mp = yakin(P, 1.5, 4)
		myaw = yaw
		sac(mp + Vector3.UP, 26, SUY, 5)
	suruyor = true
	mh = 0
	dy = 0
	nisan = false
# ---- görev
func gor() -> Dictionary:
	return Veri.GOREV[int(K.g)].adim[adim] if K.g < Veri.GOREV.size() else {}
func baslat() -> void:
	for o in kaps + role + kapi:
		o.visible = false
	for e in dusmanlar.duplicate():
		if e.gorev:
			sil(e)
	H.pat = -1
	jeton = 0
	kn = P
	var a := gor()
	G = {"i": 0, "s": 0.0, "n": 0.0, "k": 0}
	if a.is_empty():
		H.gor = ["Serbest dolaşım", "", ""]
		hed = null
		return
	if adim == 0:
		H.bolum("%d. bölüm" % (int(K.g) + 1), Veri.GOREV[int(K.g)].ad)
	if a.t == "patron":
		G["b"] = dogur(a.tur, Vector3(a.yer[0], 0, a.yer[1]), true)
	H.gor = [Veri.GOREV[int(K.g)].ad, a.get("yazi", ""), ""]
	if a.has("soz") and a.t != "konus":
		H.konus(a.soz, kurulum)
	elif a.get("holo", false):
		H.konus(a.soz, ileri)
	else:
		kurulum()
func dalga_kur() -> void:
	var a := gor()
	var m: Vector3 = Vector3(a.yer[0], 0, a.yer[1]) if a.yer else P
	for k in a.dalga[G.i]:
		var p := yakin(m, 9, 20)
		for i in 12: # göz önünde belirmesin
			if p.distance_to(P) > 11 and not gorur(p + Vector3(0, 1.4, 0), P + Vector3(0, 1.4, 0)):
				break
			p = yakin(m, 9, 24)
		if p.distance_to(P) < 8:
			p = yakin(m, 15, 24)
		dogur(k, p, true, true)
	G.k = 0
func kurulum() -> void:
	var a := gor()
	if a.has("tel"):
		H.telsiz(a.tel)
	match a.t:
		"topla":
			G["al"] = []
			for i in a.yer.size():
				kaps[i].visible = true
				kaps[i].position = Vector3(a.yer[i][0], 1.4, a.yer[i][1])
				for k in a.dusman:
					dogur(k, yakin(kaps[i].position, 4, 11), true)
		"savas":
			dalga_kur()
		"secim":
			var l := []
			for q in a.sec:
				l.append([q[0], func() -> void: K.cevat = q[1]; H.kapat(); ileri()])
			H.panel(a.bas, a.met, l)
		"yaris":
			G.s = a.sure
			G["go"] = false
			G["y"] = P
		"hack":
			for i in a.yer.size():
				role[i].visible = true
				role[i].position = Vector3(a.yer[i][0], 0, a.yer[i][1])
		"patron":
			G.b.acik = true
			if a.tur == "boss":
				direkler(3)
				H.duyur("Kalkanı besleyen üç direği kır", 5)
func ileri() -> void:
	var ver: String = gor().get("ver", "")
	adim += 1
	var M: Dictionary = Veri.GOREV[int(K.g)]
	if adim >= M.adim.size():
		K.kredi += M.ode
		H.duyur("Görev tamam: %s\n+%d kredi" % [M.ad, M.ode], 4)
		K.g = int(K.g) + 1
		adim = 0
		hp = enhp()
		S.cal("gorev")
	kaydet()
	baslat()
	if ver != "":
		silah_ver(ver)
func sonuc() -> void:
	H.konus(Veri.SON.soz, func() -> void: H.panel("Karar senin", "Deniz'in parmakları hâlâ sıcak. Fiş elinin altında.", [[Veri.SON.a[0], bitir.bind("a")], [Veri.SON.b[0], bitir.bind("b")]]))
func bitir(k: String) -> void:
	K.son = k
	dalga = {"p": Vector3(120, 0, -120), "r": 0.0, "m": 380.0}
	S.cal("yanki")
	ileri()
	H.panel(Veri.SON[k][1], Veri.SON[k][2] + "\n\n" + Veri.SON.get(K.cevat, "") + "\n\nKent açık kalıyor. Kalan anıları arayabilirsin (%d/12)." % K.ani.size(), [["Kentte kal", H.kapat]])
func uz(x: float, z: float) -> float:
	return Vector2(P.x - x, P.z - z).length()
func gorev(dt: float) -> void:
	hed = null
	H.ist = null
	var a := gor()
	var ek := ""
	if not a.is_empty():
		match a.t:
			"konus":
				var n: Vector3 = (cevat if a.kim == "cevat" else defne).position
				hed = n
				if uz(n.x, n.z) < 4 and not suruyor:
					H.ist = ["Konuş", func() -> void: H.konus(a.soz, ileri)]
			"git":
				hed = Vector3(a.yer[0][0], 0, a.yer[0][1])
				if uz(hed.x, hed.z) < a.r:
					ileri()
					return
			"topla":
				var en := 1e9
				var j := -1
				for i in a.yer.size():
					if not i in G.al:
						kaps[i].rotation.y = t
						kaps[i].position.y = 1.4 + sin(t * 2) * 0.15
						var d := uz(a.yer[i][0], a.yer[i][1])
						if d < en:
							en = d
							j = i
				hed = Vector3(a.yer[j][0], 0, a.yer[j][1])
				ek = "%d/%d" % [G.al.size(), a.yer.size()]
				if en < 3:
					H.ist = ["Al", func() -> void: G.al.append(j); kaps[j].visible = false; S.cal("topla"); sac(kaps[j].position, 24, SUY, 5); if G.al.size() == a.yer.size(): ileri()]
			"savas":
				var f := dusmanlar.filter(func(e: Dusman) -> bool: return e.gorev)
				if f.is_empty():
					if G.k == 0:
						G.k = 1
						G.i += 1
						if G.i >= a.dalga.size():
							G.s = 1.3
						else:
							G.s = 2.2
							if a.get("yardim", false) and K.cevat == "yardim":
								hp = enhp()
								H.telsiz([["cevat", "Sana ilaç attım kızım. Ayakta kal."]])
							else:
								hp = minf(enhp(), hp + 25)
					G.s -= dt
					if G.s <= 0:
						if G.i >= a.dalga.size():
							ileri()
							return
						dalga_kur()
				else:
					var en := 1e9
					for e in f:
						if e.position.distance_to(P) < en:
							en = e.position.distance_to(P)
							hed = e.position
				ek = "Dalga %d/%d   Kalan %d" % [mini(G.i + 1, a.dalga.size()), a.dalga.size(), f.size()]
			"yaris":
				var q: Array = a.yer[G.i]
				hed = Vector3(q[0], 0, q[1])
				kapi[0].visible = true
				kapi[0].position = Vector3(q[0], 2.6, q[1])
				kapi[0].rotation.y = atan2(q[0] - G.y.x, q[1] - G.y.z)
				kapi[1].visible = G.i + 1 < a.yer.size()
				if kapi[1].visible:
					var r: Array = a.yer[G.i + 1]
					kapi[1].position = Vector3(r[0], 2.6, r[1])
					kapi[1].rotation.y = atan2(r[0] - q[0], r[1] - q[1])
				if G.go:
					G.s -= dt
				ek = "%.1f sn  %d/%d" % [G.s, G.i, a.yer.size()] if G.go else "Süre ilk kapıda başlar"
				if uz(q[0], q[1]) < 5.5:
					G.go = true
					S.cal("topla")
					titre(25)
					sac(kapi[0].position, 30, KEHR, 9)
					G.y = hed
					G.i += 1
					if G.i >= a.yer.size():
						ileri()
						return
				if G.s <= 0:
					H.duyur("Akıntı döndü. İlk kapıdan yeniden dene")
					baslat()
			"hack":
				var q: Array = a.yer[G.i]
				hed = Vector3(q[0], 0, q[1])
				if uz(q[0], q[1]) < 9:
					G.s += dt
					G.n -= dt
					if randf() < dt * 5:
						S.cal("hack", -10)
					if G.n <= 0 and dusmanlar.size() < 6:
						G.k += 1
						G.n = 4.2
						dogur(a.dusman[G.k % a.dusman.size()], yakin(hed, 14, 22), true, true)
				ek = "Röle %d/3  %%%d" % [G.i + 1, mini(100, int(G.s * 5))]
				if G.s >= 20:
					sac(hed + Vector3.UP * 5, 40, SUY, 9)
					S.cal("gorev")
					G.s = 0.0
					G.i += 1
					if G.i >= 3:
						ileri()
						return
					else:
						H.duyur("Röle sustu")
			"patron":
				if not is_instance_valid(G.get("b")) or G.b.hp <= 0:
					ileri()
					if a.tur == "yavuz":
						H.telsiz([["yavuz", "Kapıyı bana... içeriden açtılar, Mira."], ["yavuz", "Çayını kim koyuyorsa... ona sor."]])
					else:
						H.duyur("Bekçi sustu", 4)
					return
				hed = G.b.position
				H.pat = G.b.hp / G.b.enb
				H.pata = "Yavuz" if a.tur == "yavuz" else "Bekçi"
				if uz(a.yer[0], a.yer[1]) > 55:
					ek = "Geri dön"
			"karar":
				hed = Vector3(120, 0, -120)
				if uz(120, -120) < 5:
					H.ist = ["Uzan", sonuc]
	else:
		ek = "Anılar %d/12" % K.ani.size()
	H.gor[2] = ek
	if H.ist == null and not suruyor and uz(defne.position.x, defne.position.z) < 4:
		H.ist = ["Klinik", H.dukkan]
# ---- döngü
func _process(dt: float) -> void:
	if not hazir:
		return
	var ham := maxf(dt, 0.0001)
	dt = minf(dt, 0.05)
	if yavas > 0:
		yavas -= dt
		dt *= lerpf(1.0, yavk, clampf(yavas * 6.0, 0.0, 1.0))
	hk = dt / ham # kare atlansa ya da zaman yavaşlasa bile hareket doğru kalsın
	t += dt
	if mod == "oyun":
		oyna(dt)
	S.surus(suruyor and mod == "oyun", absf(mh))
	if mod != "panel":
		gorunum(dt)
		kamera(dt)
		W.guncelle(dt, kam)
	H.hed = hed
	if mod == "oyun" and test == "":
		fps += dt
		fpsn += 1
		if fpsn >= 150:
			var f := fpsn / fps
			fps = 0
			fpsn = 0
			if f < 27 and K.kalite > 0:
				K.kalite = int(K.kalite) - 1
				W.kalite(K.kalite)
				kaydet()
func oyna(dt: float) -> void:
	ab -= dt
	atilb = maxf(0, atilb - dt)
	yankib = maxf(0, yankib - dt)
	olmez -= dt
	guvenli += dt
	nis = maxf(0, nis - dt * 0.8)
	bosta += dt
	if guvenli > 4:
		hp = minf(enhp(), hp + dt * 9)
	acilma = maxf(0, acilma - dt * 2.4)
	tepk = tepk.lerp(Vector2.ZERO, 1 - exp(-dt * 11))
	fovz = lerpf(fovz, 0.0, 1 - exp(-dt * 5))
	serit -= dt
	jeton = dusmanlar.filter(func(e: Dusman) -> bool: return e.kac > 0).size()
	if dolt > 0:
		dolt -= dt
		mira.doldur = clampf(dolt / float(Veri.SILAH[sil_].dol), 0.0, 1.0)
		if dolt <= 0:
			mermi_[sil_] = sarj(sil_)
			S.cal("doldur", -5, 1.5)
	elif ab < -1.4 and int(mermi_[sil_]) < sarj(sil_) * 0.55:
		doldur()
	for q in yonv.duplicate():
		q[1] -= dt
		if q[1] <= 0:
			yonv.erase(q)
	for q in sayi.duplicate():
		q[3] -= dt
		q[0].y += dt * 0.9
		if q[3] <= 0:
			sayi.erase(q)
	var g := giris()
	var su := W.suda(P)
	var on := P
	if suruyor:
		var top := 27.0 * (1 + 0.14 * sv("motor"))
		mh += clampf(-g.y * top - mh, -26 * dt, 17 * dt) * (1.0 if absf(g.y) > 0.1 else 0.55)
		myaw -= g.x * dt * 2.1 * clampf(absf(mh) / 9, 0, 1) * (signf(mh) if mh != 0 else 1.0)
		mv = mv.lerp(Vector3(sin(myaw), 0, cos(myaw)) * mh, minf(1, dt * 5))
		mb.global_position = Vector3(mp.x, 1.05, mp.z)
		mb.velocity = mv * hk
		mb.move_and_slide()
		if mb.get_slide_collision_count() > 0:
			if absf(mh) > 14:
				sars = 0.2
				sac(mp + Vector3.UP, 8, KEHR, 5, 0.05)
			mv = mb.velocity / hk
			mh *= exp(-dt * 5)
		mp = Vector3(mb.global_position.x, 0, mb.global_position.z)
		P = mp
		if W.suda(mp) and absf(mh) > 5 and randf() < dt * 60:
			sac(mp - Vector3(sin(myaw), -0.1, cos(myaw)) * 1.5, 3, DAM, 3.6, 0.06, 0.5)
		if bosta > 0.5 and absf(mh) > 3 and not atesli:
			yaw = lerp_angle(yaw, myaw, minf(1, dt * 2.6))
			pit = lerpf(pit, -0.12, dt)
	else:
		var y := yon() * 7.0 * (0.5 if su else 1.0) * (0.62 if nisan else 1.0)
		var v := hizv
		v.y = 0
		if atils > 0:
			atils -= dt
			v = atily
			duman(P + Vector3(0, 0.7, 0), Vector3.ZERO, 0.7, 0.25, Color(0.10, 0.5, 0.9, 0.30))
			for e in dusmanlar.duplicate():
				if e.ins and e.sersem <= 0 and e.position.distance_to(P) < 1.25:
					S.cal("yumruk")
					sars = 0.2
					var iy := atily.normalized()
					if not e.tur in ["agir", "yavuz"]:
						e.itme += iy * 10
						e.sersem = 1.4
					hasar(e, 45, e.orta(), iy, false, 7.0)
		else:
			v = v.lerp(y, minf(1, dt * (4.0 if P.y > 0.05 else 12.0)))
		dy -= 19 * dt
		P.y += dy * dt
		if P.y <= 0:
			if havada and dy < -4:
				S.cal("adim", 2)
				mira.inis = 0.7
			P.y = 0
			dy = 0
		havada = P.y > 0.12
		cb.global_position = Vector3(P.x, 0.95 + minf(P.y, 2.5), P.z)
		cb.velocity = v * hk
		cb.move_and_slide()
		P.x = cb.global_position.x
		P.z = cb.global_position.z
		v = cb.velocity / hk
		hizv = Vector3(v.x, 0, v.z)
		var h := hizv.length()
		adimp += h * dt
		if adimp > 2.1 and not havada:
			adimp = 0
			S.cal("adim", -8 if not su else -3, 1.0 if not su else 0.7)
			if su:
				sac(P + Vector3.UP * 0.1, 5, DAM, 2.4, 0.045, 0.4)
		var is_ := yaw if nis > 0 or nisan or atesli else atan2(v.x, v.z) if h > 0.6 else yuz
		yuz = lerp_angle(yuz, is_, minf(1, dt * 13))
	hizv = (P - on) / maxf(dt, 0.001) if suruyor else hizv
	hedef_bul()
	if kilit and (atesli or nisan) and bosta > 0.12:
		var d := kilit.orta() - kam.global_position
		yaw = lerp_angle(yaw, atan2(d.x, d.z), dt * 3.2)
		pit = lerpf(pit, asin(clampf(d.normalized().y, -1, 1)), dt * 3.0)
	if atesli and ab <= 0:
		ates()
	if dusmanlar.any(func(e: Dusman) -> bool: return e.acik and e.gorev):
		W.bosalt = 2.0
	# siper: bariyer dibinde ateş etmiyorsan kendiliğinden çömel
	var sp := false
	if not suruyor and not nisan and nis <= 0.25 and not atesli and hizv.length() < 2.0 and dusmanlar.any(func(e: Dusman) -> bool: return e.acik):
		for q in W.K.siper:
			if uz(q[0], q[1]) < float(q[2]) + 0.5:
				sp = true
				break
	mira.cok = 1.0 if sp else 0.0
	for e in dusmanlar.duplicate():
		if is_instance_valid(e):
			e.guncelle(dt)
	var gv := P + Vector3(0, 0.55 if mira.cok > 0.5 else 1.05, 0)
	var gr_ := 0.38 if mira.cok > 0.5 else 0.48
	for i in 90:
		var m: Array = mer[i]
		if m[0] > 0:
			m[0] -= dt
			var e: Vector3 = m[1]
			m[1] += m[2] * dt
			var yk_ := Geometry3D.get_closest_point_to_segment(gv, e, m[1])
			var du: Dictionary = isinla(e, m[1])
			if yk_.distance_to(gv) < gr_ and (du.is_empty() or e.distance_to(du.position) > e.distance_to(yk_)):
				canver(m[3], m[4])
				m[0] = 0.0
			elif du or m[1].y < 0:
				if du:
					sac(du.position, 4, KEHR, 3.5, 0.03, 0.3)
					duman(du.position + du.normal * 0.1, du.normal, 0.3, 0.4, Color(0.3, 0.3, 0.34, 0.4))
					delik(du.position, du.normal, 0.12)
				m[0] = 0.0
			elif not m[5] and yk_.distance_to(gv) < 1.7:
				m[5] = true
				S.cal("vizz", -5)
			merm.set_instance_transform(i, Transform3D(Basis.looking_at(m[2].normalized(), Vector3(0.01, 1, 0)) * Basis.from_scale(Vector3.ONE * clampf(m[1].distance_to(kam.global_position) / 9.0, 0.12, 1.0)), m[1]) if m[0] > 0 else Transform3D(Basis(), Vector3(0, -50, 0)))
	for d in dar:
		if d.o.visible:
			d.r += dt * 14
			d.o.scale = Vector3(d.r, 14, d.r)
			if d.k and absf(uz(d.o.position.x, d.o.position.z) - d.r) < 0.7:
				d.k = false
				if P.y < 0.55:
					canver(20)
			if d.r > 36:
				d.o.visible = false
	if mod != "oyun":
		return
	for i in aniler.size():
		if aniler[i].visible and uz(aniyer[i].x, aniyer[i].z) < 2.2:
			K.ani.append(i)
			K.kredi += 50
			kaydet()
			S.cal("topla")
			sac(aniyer[i], 30, SUY, 6)
			H.duyur(Veri.ANI[i], 6)
	var sav := dusmanlar.filter(func(e: Dusman) -> bool: return e.acik).size()
	S.hedef = 1.0 if sav else 0.7 if G.get("go", false) else 0.0
	gez -= dt
	if gez < 0:
		gez = 9
		if K.g > 0 and dusmanlar.size() < 4 and not gor().get("t", "") in ["patron", "yaris", "hack", "savas", "git"] and P.distance_to(EV) > 60:
			var q := yakin(P, 50, 80)
			if not W.suda(q) and q.distance_to(EV) > 50:
				for k in [["asker", "asker"], ["asker", "drone"], ["asker", "kasap"]].pick_random():
					dogur(k, yakin(q, 1, 6))
	gorev(dt)
func gorunum(dt: float) -> void:
	var gi := giris() if mod == "oyun" else Vector2.ZERO
	egim = lerpf(egim, gi.x * clampf(mh / 20, -1, 1) * 0.42 if suruyor else 0.0, minf(1, dt * 6))
	motor.position = Vector3(mp.x, sin(t * 2.3) * 0.05 + 0.02, mp.z)
	motor.rotation = Vector3(-clampf(mh, -9, 40) * 0.002, myaw, egim)
	var su := not suruyor and W.suda(P)
	var h := Vector2(hizv.x, hizv.z).length() if mod == "oyun" else 0.0
	mira.position = motor.position + Vector3(0, 0.0, 0) if suruyor else Vector3(P.x, P.y - (0.5 if su else 0.0), P.z)
	mira.rotation = Vector3(0, myaw if suruyor else yuz, egim if suruyor else 0.0)
	mira.hiz = 0.0 if suruyor else h
	mira.binis = 1.0 if suruyor else 0.0
	mira.nisan = 1.0 if (nis > 0 or nisan or atesli) and mod == "oyun" else 0.0
	mira.bak = Vector2(wrapf(yaw - mira.rotation.y, -PI, PI) + 0.035, pit + tepk.y)
	mira.yonel = wrapf(atan2(hizv.x, hizv.z) - mira.rotation.y, -PI, PI) if h > 0.3 else 0.0
	if dolt <= 0:
		mira.doldur = 0.0
	mira.yere = 0.0 if havada else 1.0
	mira.dash = move_toward(mira.dash, 1.0 if atils > 0 else 0.0, dt * 9)
	mira.silah.visible = mod != "soz" and (mira.nisan > 0 or not suruyor)
	mira.guncelle(dt)
	var ko: String = H.lines[H.li][0] if mod == "soz" and H.li < H.lines.size() else ""
	for q in [[cevat, "cevat"], [defne, "defne"]]:
		var n: Insan = q[0]
		var y := P - n.position
		if y.length() < 60:
			n.konusma = move_toward(n.konusma, 1.0 if ko == q[1] else 0.0, dt * 3)
			n.bak.x = lerpf(n.bak.x, clampf(wrapf(atan2(y.x, y.z) - n.rotation.y, -PI, PI), -0.9, 0.9) if y.length() < 9 else 0.0, dt * 4)
			n.guncelle(dt)
	mira.konusma = move_toward(mira.konusma, 0.7 if ko == "mira" else 0.0, dt * 3)
	for i in aniler.size():
		aniler[i].visible = not (i in K.ani or float(i) in K.ani)
		aniler[i].rotation.y = t * 1.3
		aniler[i].position.y = 1.3 + sin(t * 2 + i) * 0.15
	for i in 240:
		var q: Array = pt[i]
		if q[0] > 0:
			q[0] -= dt
			q[2].y -= q[5] * dt
			q[1] += q[2] * dt
			if q[1].y < 0.03:
				q[1].y = 0.03
				q[2].y *= -0.35
			ptm.set_instance_transform(i, Transform3D(Basis(Vector3(0.6, 0.64, 0.48), i + t * 4).scaled(Vector3.ONE * maxf(0.001, q[3] * q[0] / q[4])), q[1]) if q[0] > 0 else Transform3D(Basis(), Vector3(0, -50, 0)))
	for q in iz:
		if q[0].visible:
			q[1] -= dt * (q[3] if q.size() > 3 else 9.0)
			q[2].albedo_color.a = maxf(0, q[1])
			if q[1] <= 0:
				q[0].visible = false
	for q in parl:
		if q[1] > 0:
			q[1] -= dt
			if q[1] <= 0:
				q[0].visible = false
	for i in 70:
		var q: Array = dum[i]
		if q[0] > 0:
			q[0] -= dt
			q[3] *= exp(-dt * 2.5)
			q[2] += q[3] * dt
			var u: float = 1.0 - q[0] / q[1]
			dumm.set_instance_transform(i, Transform3D(Basis(kam.global_basis.x, kam.global_basis.y, kam.global_basis.z).rotated(kam.global_basis.z, q[5] + u * 0.6).scaled(Vector3.ONE * q[4] * (0.6 + u * 1.6)), q[2]) if q[0] > 0 else Transform3D(Basis(), Vector3(0, -50, 0)))
			var c: Color = q[6]
			c.a *= (1.0 - u) * minf(1.0, u * 8.0 + 0.3)
			dumm.set_instance_custom_data(i, c)
	for q in olu.duplicate():
		q[1] += dt
		q[0].guncelle(dt)
		if q[1] > 1.6 and not q[2] and q[0].dp.size() > 0:
			q[2] = true
			var yp: Vector3 = q[0].to_global(q[0].dp[1])
			if not W.suda(yp):
				delik(Vector3(yp.x, 0.02, yp.z), Vector3.UP, 1.5, true)
		if q[1] > 16.0:
			q[0].position.y -= dt * 0.25
		if q[1] > 19.0:
			olu.erase(q)
			q[0].queue_free()
	isik = maxf(0, isik - dt * 9)
	W.isiklar(P, dt)
	W.parcaciklar(P if mod != "menu" else kam.position, dt)
	omni.light_energy = 0.4 + isik * 1.3
	if isik <= 0.05:
		omni.position = P + Vector3(0, 2.2, 0)
	var z := W.zemin
	z.set_shader_parameter("oyuncu", Vector4(omni.position.x, 1.4, omni.position.z, 0.35 + isik * 2.2 + (0.5 if suruyor else 0.0)))
	if dalga:
		dalga.r += dt * (32.0 if dalga.m < 50 else 48.0)
		z.set_shader_parameter("yanki", Vector4(dalga.p.x, dalga.p.z, dalga.r, 1 - dalga.r / dalga.m))
		if dalga.r > dalga.m:
			dalga = {}
			z.set_shader_parameter("yanki", Vector4(0, 0, -1, 0))
	var gl := PackedVector4Array()
	gl.append(Vector4(mp.x, mp.z, 1.7, 0.75))
	if not suruyor:
		gl.append(Vector4(P.x, P.z, 0.7, clampf(0.85 - P.y * 0.3, 0, 1)))
	for n in [cevat, defne]:
		gl.append(Vector4(n.position.x, n.position.z, 0.75, 0.8))
	for e in dusmanlar:
		if gl.size() < 12:
			gl.append(Vector4(e.position.x, e.position.z, e.d.r * 1.4, 0.6))
	while gl.size() < 12:
		gl.append(Vector4(0, 0, 0.01, 0))
	z.set_shader_parameter("golge", gl)
	yara = maxf(0.3 + sin(t * 5) * 0.08 if hp < enhp() * 0.3 and mod == "oyun" else 0.0, yara - dt * 1.6)
	var tp: String = gor().get("t", "") if basladi else "yaris"
	isin.visible = hed != null and mod != "menu" and not tp in ["yaris", "patron", "savas"]
	hal.visible = isin.visible
	if hed != null:
		isin.position = Vector3(hed.x, 30, hed.z)
		hal.position = Vector3(hed.x, 0.1, hed.z)
		var r := 9.0 if tp == "hack" else 1.5 + sin(t * 3) * 0.15
		hal.scale = Vector3(r, 1, r)
func kamera(dt: float) -> void:
	var k := 1 - exp(-dt * 5)
	sars = maxf(0, sars - dt)
	if mod == "menu":
		var s := t * 0.05
		# menü: Boğaz boyunca spline üzerinde süzülen kamera
		var L := W.menu_yol.get_baked_length()
		var u := (0.5 - 0.5 * cos(s * 0.55)) * L
		kam.position = W.menu_yol.sample_baked(u, true)
		kam.look_at(W.menu_bak.sample_baked(u / L * W.menu_bak.get_baked_length(), true))
		kam.fov = 52
		return
	if mod == "soz" and H.li < H.lines.size():
		var w: String = H.lines[H.li][0]
		var n: Insan = {"cevat": cevat, "defne": defne, "mira": mira}.get(w)
		if not n:
			n = holo_al(w)
		var h := n.kafa() + Vector3(0, 0.02, 0)
		var bak_ := n.rotation.y
		var yan_ := 0.42 if H.li % 2 else -0.36
		var g := h + Vector3(sin(bak_ + yan_), 0.03, cos(bak_ + yan_)) * (0.95 if H.li % 3 else 1.35)
		var rr := isinla(h + (g - h) * 0.3, g)
		if rr:
			yan_ = -yan_ * 1.8
			g = h + Vector3(sin(bak_ + yan_), 0.05, cos(bak_ + yan_)) * 0.95
		if H.li != _sl:
			_sl = H.li
			kam.position = g
			lk = h
		kam.position = kam.position.lerp(g + kam.global_basis.x * sin(t * 0.5) * 0.02, k)
		var kay := -0.17 if yan_ > 0 else 0.17
		lk = lk.lerp(h + kam.global_basis.x * kay - Vector3(0, 0.10, 0), k)
		kam.look_at(lk)
		kam.fov = 34
		return
	_sl = -1
	for q in holo.values():
		q.visible = false
	var c := cos(pit)
	var d := Vector3(sin(yaw) * c, sin(pit), cos(yaw) * c)
	var sag := Vector3(-cos(yaw), 0, sin(yaw))
	var is_ := 5.4 if suruyor else (1.15 if sil_ != "rayli" else 0.7) if nisan else 2.55
	kd = lerpf(kd, is_, minf(1, dt * 7))
	var f := P + Vector3(0, 1.9 if suruyor else (1.56 if mira.cok < 0.5 else 1.28), 0)
	var yn := 0.0 if suruyor else 0.55
	if yn > 0:
		var r := isinla(f, f + sag * (yn + 0.25))
		f += sag * (maxf(0, f.distance_to(r.position) - 0.25) if r else yn)
	var r2 := isinla(f, f - d * (kd + 0.3))
	var u := maxf(0.4, f.distance_to(r2.position) - 0.3) if r2 else kd
	kam.position = f - d * minf(u, kd)
	kam.position.y = maxf(0.3, kam.position.y)
	if sars > 0:
		kam.position += Vector3(randf() - 0.5, randf() - 0.5, 0) * sars * 0.2
	kam.look_at(kam.position + d)
	kam.rotation.y += tepk.x
	kam.rotation.x += tepk.y
	kam.rotation.z = egim * 0.18
	lk = kam.position + d * 3
	kam.fov = lerpf(kam.fov, float(Veri.SILAH[sil_].zum) if nisan else 62.0 + fovz + (absf(mh) * 0.45 if suruyor else 0.0), minf(1, dt * 8))

var _sl := -1
func holo_al(w: String) -> Insan:
	if not holo.has(w):
		var n := Insan.new()
		add_child(n)
		n.kur(w)
		n.ozel("holo", 1.0)
		holo[w] = n
	var n: Insan = holo[w]
	if not n.visible or n.position.distance_to(P) > 6:
		n.position = P + Vector3(sin(mira.rotation.y), 0, cos(mira.rotation.y)) * 2.0
		n.rotation.y = mira.rotation.y + PI
	n.visible = true
	n.konusma = 0.8
	n.guncelle(get_process_delta_time())
	return n
