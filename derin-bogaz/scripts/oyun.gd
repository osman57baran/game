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
var isi := 0.0
var kizgin := false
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
	return {"g": 0, "kredi": 0, "par": {}, "ani": [], "son": "", "kalite": 1, "hassas": 1, "ses": true}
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
			K.merge(j, true)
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
	var km := W.govde()
	add_child(mira)
	mira.kur("mira", W.K.bones, km)
	mira.silah_tak(W.govde())
	mira.atki_tak(W.govde(Color(0.9, 0.9, 0.9)))
	add_child(cevat)
	cevat.kur("cevat", W.K.bones, W.govde())
	cevat.position = Vector3(-36.6, 0, 13)
	cevat.rotation.y = PI / 2
	add_child(defne)
	defne.kur("defne", W.K.bones, W.govde())
	defne.position = Vector3(-38, 0, 34)
	defne.rotation.y = PI / 2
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
	um.albedo_color = Color(5, 1.1, 0.5)
	var sm := SphereMesh.new()
	sm.radius = 0.17
	sm.height = 0.34
	sm.radial_segments = 8
	sm.rings = 4
	merm = W.coklu(sm, 90, um).multimesh
	for i in 90:
		mer.append([0.0, Vector3.ZERO, Vector3.ZERO, 0.0])
		merm.set_instance_transform(i, Transform3D(Basis(), Vector3(0, -50, 0)))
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
	for i in 7:
		var o := MeshInstance3D.new()
		var c := CylinderMesh.new()
		c.top_radius = 0.022
		c.bottom_radius = 0.022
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
		iz.append([o, 0.0, m])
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
		H.duyur(Veri.GOREV[int(K.g)].ad if K.g < Veri.GOREV.size() else "Kent seni hatırlıyor")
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
	for e in dusmanlar.duplicate():
		sil(e)
	mp = Vector3(-30, 0, 20)
	basla()
# ---- girdi
func bas(k: String) -> void:
	match k:
		"ates":
			atesli = true
		"nisan":
			nisan = not nisan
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
func bakis(d: Vector2) -> void:
	var h: float = [0.0032, 0.0048, 0.007][int(K.hassas)] * (0.6 if nisan else 1.0) * (0.62 if kilit != null and atesli else 1.0)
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
	var m := {KEY_SPACE: "zipla", KEY_SHIFT: "atil", KEY_Q: "yanki", KEY_F: "motor", KEY_E: "kullan", KEY_ESCAPE: "dur", KEY_CTRL: "ates"}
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
func mermi(p: Vector3, y: Vector3, h: float, d: float) -> void:
	for m in mer:
		if m[0] <= 0:
			m[0] = 4.0
			m[1] = p
			m[2] = y.normalized() * h
			m[3] = d
			return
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
func canver(d: float) -> void:
	if olmez > 0 or mod != "oyun":
		return
	hp -= d
	guvenli = 0
	yara = minf(1, yara + 0.5)
	sars = 0.35
	S.cal("yara")
	titre(45)
	if hp <= 0:
		var l := int(K.kredi * 0.1)
		K.kredi -= l
		kaydet()
		suruyor = false
		H.panel("Akıntı seni aldı", "Cevat Usta seni kıyıdan çekti. %sBu adım baştan başlayacak." % ("%d kredi suya gitti. " % l if l else ""), [["Ayağa kalk", dirilt]])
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
	P = Vector3(120, 0, -96) if K.g == 4 and adim > 0 else EV
	mp = P + Vector3(3, 0, 3)
	baslat()
func hasar(e: Dusman, d: float, p: Vector3) -> void:
	H.isabet = 1.0
	e.acik = true
	if e.kalkan:
		sac(p, 5, SUY, 4)
		S.cal("arayuz", -6)
		return
	e.hp -= d
	e.par = 1
	S.cal("isabet", -3)
	if e.hp > 0:
		return
	S.cal("patlama")
	sac(e.position, 90 if e.tur == "boss" else 26, MERC, 16.0 if e.tur == "boss" else 8.0, 0.12, 0.9)
	sac(e.position, 14, Color(0.12, 0.15, 0.15), 6, 0.22, 1.1)
	sars = 0.25
	titre(30)
	K.kredi += int(e.d.cr)
	isik = 1.6
	omni.position = e.position
	if e.d.cr:
		H.duyur("+%d kredi" % e.d.cr, 1.0)
	var dir := e.tur == "pylon"
	sil(e)
	if dir and G.has("b") and is_instance_valid(G.b) and not dusmanlar.any(func(x: Dusman) -> bool: return x.tur == "pylon"):
		G.b.kalkan = false
		H.duyur("Kalkan düştü, vur")
func hedef_bul() -> void:
	kilit = null
	var o := kam.global_position
	var f := -kam.global_basis.z
	var en := 0.24 if not nisan else 0.12
	for e in dusmanlar:
		var d: Vector3 = e.position - o
		var l := d.length()
		if l > 70 or l < 0.5 or not e.acik and l > 40:
			continue
		var a := f.angle_to(d) - atan(e.d.r / l)
		if a < en and gorur(o + d / l * minf(kd, l * 0.5), e.position - d / l * (e.d.r + 0.1)):
			en = maxf(a, 0)
			kilit = e
func ates() -> void:
	ab = 0.15
	nis = 1.0
	var o := kam.global_position
	var f := -kam.global_basis.z
	var son: Vector3
	if kilit:
		son = kilit.position + Vector3(randf_range(-0.15, 0.15), randf_range(-0.1, 0.25), randf_range(-0.15, 0.15)) * kilit.d.r
	else:
		var r := isinla(o + f * kd, o + f * 90)
		son = r.position if r else o + f * 90
	var nz: Vector3 = mira.silah.global_transform * Vector3(0, 0.056, 0.55)
	var q: Array = iz[izi]
	izi = (izi + 1) % 7
	q[1] = 1.0
	q[0].visible = true
	var d := son - nz
	var y := d.normalized()
	var x := y.cross(Vector3(0.01, 1, 0.02)).normalized()
	q[0].global_transform = Transform3D(Basis(x, d, x.cross(y)), (nz + son) / 2)
	S.cal("ates", -2)
	isi += 9.0 / (1 + 0.33 * sv("isi"))
	pit += 0.005
	isik = 1.0
	omni.position = nz
	if isi >= 100:
		isi = 100
		kizgin = true
		S.cal("isindi")
	sac(son, 6, SUY, 4, 0.05, 0.35)
	if kilit:
		hasar(kilit, 17 * (1 + 0.25 * sv("guc")), son)
	for h in W.hk:
		if h.pos.distance_squared_to(P) < 480:
			h.k = 5.0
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
				e.sersem = 2.6
			hasar(e, 28 + 10 * sv("yanki"), e.position)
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
	var a := gor()
	G = {"i": 0, "s": 0.0, "n": 0.0, "k": 0}
	if a.is_empty():
		H.gor = ["Serbest dolaşım", "", ""]
		hed = null
		return
	if a.t == "patron":
		G["b"] = dogur("boss", Vector3(120, 0, -120), true)
	H.gor = [Veri.GOREV[int(K.g)].ad, a.get("yazi", "Cevat Usta ile konuş" if a.get("kim") == "cevat" else "Defne ile konuş"), ""]
	if a.has("soz") and a.t != "konus":
		H.konus(a.soz, kurulum)
	else:
		kurulum()
func kurulum() -> void:
	var a := gor()
	match a.t:
		"topla":
			G["al"] = []
			for i in a.yer.size():
				kaps[i].visible = true
				kaps[i].position = Vector3(a.yer[i][0], 1.4, a.yer[i][1])
				for k in a.dusman:
					dogur(k, yakin(kaps[i].position, 4, 11), true)
		"vur":
			for k in a.dusman:
				dogur(k, yakin(P, 12, 20), true, true)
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
			direkler(3)
			H.duyur("Kalkanı besleyen üç direği kır", 5)
func ileri() -> void:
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
func sonuc() -> void:
	H.konus(Veri.SON.soz, func() -> void: H.panel("Karar senin", "Kapağın altındaki su ışıldıyor. Elin kolda.", [[Veri.SON.a[0], bitir.bind("a")], [Veri.SON.b[0], bitir.bind("b")]]))
func bitir(k: String) -> void:
	K.son = k
	dalga = {"p": Vector3(120, 0, -120), "r": 0.0, "m": 380.0}
	S.cal("yanki")
	ileri()
	H.panel(Veri.SON[k][1], Veri.SON[k][2] + "\n\nKent açık kalıyor. Kalan anıları arayabilirsin (%d/12)." % K.ani.size(), [["Kentte kal", H.kapat]])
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
			"vur":
				var f := dusmanlar.filter(func(e: Dusman) -> bool: return e.gorev)
				if f.is_empty():
					ileri()
					return
				hed = f[0].position
				ek = "Kalan %d" % f.size()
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
					H.duyur("Bekçi sustu", 4)
					return
				hed = G.b.position
				H.pat = G.b.hp / G.b.enb
				if uz(120, -120) > 55:
					ek = "Meydana dön"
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
	hk = dt / ham # kare atlansa bile hareket sabit kalsın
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
	if guvenli > 6:
		hp = minf(enhp(), hp + dt * 9)
	isi = maxf(0, isi - dt * (55.0 if kizgin else 48.0 if ab < -0.15 else 10.0))
	if kizgin and isi <= 0:
		kizgin = false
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
			sac(P + Vector3.UP * 0.9, 2, MERC, 1, 0.06, 0.35, 0)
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
	if kilit and atesli and bosta > 0.12:
		var d := kilit.position - kam.global_position
		yaw = lerp_angle(yaw, atan2(d.x, d.z), dt * 3.2)
		pit = lerpf(pit, asin(clampf(d.normalized().y, -1, 1)), dt * 3.0)
	if atesli and ab <= 0 and not kizgin:
		ates()
	for e in dusmanlar.duplicate():
		if is_instance_valid(e):
			e.guncelle(dt)
	var gv := P + Vector3(0, 1.1, 0)
	for i in 90:
		var m: Array = mer[i]
		if m[0] > 0:
			m[0] -= dt
			var e: Vector3 = m[1]
			m[1] += m[2] * dt
			if m[1].distance_to(gv) < 0.65:
				canver(m[3])
				m[0] = 0.0
			elif m[1].y < 0 or not gorur(e, m[1]):
				sac(e, 4, MERC, 3, 0.05, 0.3)
				m[0] = 0.0
			merm.set_instance_transform(i, Transform3D(Basis(), m[1] if m[0] > 0 else Vector3(0, -50, 0)))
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
		if K.g > 0 and dusmanlar.size() < 4 and not gor().get("t", "") in ["patron", "yaris", "hack"] and P.distance_to(EV) > 60:
			var q := yakin(P, 50, 80)
			if not W.suda(q) and q.distance_to(EV) > 50:
				for k in [["drone", "drone"], ["guard", "drone"], ["guard", "guard"]].pick_random():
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
	mira.bak = Vector2(wrapf(yaw - mira.rotation.y, -PI, PI), pit)
	mira.yere = 0.0 if havada else 1.0
	mira.dash = move_toward(mira.dash, 1.0 if atils > 0 else 0.0, dt * 9)
	mira.silah.visible = mira.nisan > 0 or not suruyor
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
			q[1] -= dt * 9
			q[2].albedo_color.a = maxf(0, q[1])
			if q[1] <= 0:
				q[0].visible = false
	isik = maxf(0, isik - dt * 7)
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
	isin.visible = hed != null and mod != "menu" and not tp in ["yaris", "patron", "vur"]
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
		kam.position = Vector3(W.bogaz(68) - 6 + sin(s) * 4, 4.2 + sin(s * 1.7), 68)
		kam.look_at(Vector3(20 + sin(s) * 8, 17, -60))
		kam.fov = 50
		return
	if mod == "soz" and H.li < H.lines.size():
		var w: String = H.lines[H.li][0]
		var n: Insan = {"cevat": cevat, "defne": defne, "mira": mira}.get(w)
		if n:
			var y := n.rotation.y + (0.45 if w != "mira" else -0.5)
			var h := n.global_position + Vector3(0, 1.58, 0)
			var g := h + Vector3(sin(y), 0.02, cos(y)) * 1.25
			if w == "mira" and not bos(g, 0.15):
				g = h + Vector3(sin(y + 2), 0.1, cos(y + 2)) * 1.6
			kam.position = kam.position.lerp(g, k) if kam.position.distance_to(g) < 7 else g
			lk = lk.lerp(h - kam.global_basis.x * 0.18, k * 1.3) if lk.distance_to(h) < 6 else h
			kam.look_at(lk)
			kam.fov = lerpf(kam.fov, 38, k)
		else:
			var bo := Vector3(120 + 4.0, 1.5, -120 + (11 if w == "bekci" else 6))
			kam.position = kam.position.lerp(bo, k) if kam.position.distance_to(bo) < 14 else bo
			lk = Vector3(120, 6.2 if w == "bekci" else 1.0, -120)
			kam.fov = 60
			kam.look_at(lk)
		return
	var c := cos(pit)
	var d := Vector3(sin(yaw) * c, sin(pit), cos(yaw) * c)
	var sag := Vector3(-cos(yaw), 0, sin(yaw))
	var is_ := 5.6 if suruyor else 1.9 if nisan else 3.5
	kd = lerpf(kd, is_, minf(1, dt * 7))
	var f := P + Vector3(0, 1.9 if suruyor else 1.62, 0)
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
	kam.rotation.z = egim * 0.18
	lk = kam.position + d * 3
	kam.fov = lerpf(kam.fov, 38.0 if nisan else 58.0 + (absf(mh) * 0.45 if suruyor else 0.0), minf(1, dt * 8))
