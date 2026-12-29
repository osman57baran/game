class_name Dusman extends Node3D
# İnsan düşmanlar (siper alır, kanattan dolanır, yaylım açar), dronlar, Yavuz ve Bekçi
const T := {
	"asker": {"hp": 80.0, "r": 0.45, "y": 0.0, "sp": 4.1, "dm": 3.2, "cr": 25, "far": 13.0, "yak": 7.0, "sil": "tufek", "n": 4, "ara": 0.11, "din": 1.5, "sac": 0.030},
	"kasap": {"hp": 105.0, "r": 0.45, "y": 0.0, "sp": 6.6, "dm": 12.0, "cr": 30, "far": 1.3, "yak": 0.0, "sil": "bicak", "n": 0, "ara": 0.0, "din": 1.0, "sac": 0.0},
	"nisanci": {"hp": 65.0, "r": 0.45, "y": 0.0, "sp": 3.4, "dm": 32.0, "cr": 45, "far": 30.0, "yak": 18.0, "sil": "rayli", "n": 1, "ara": 0.0, "din": 2.6, "sac": 0.0},
	"agir": {"hp": 380.0, "r": 0.6, "y": 0.0, "sp": 2.2, "dm": 2.0, "cr": 90, "far": 11.0, "yak": 5.0, "sil": "mini", "n": 16, "ara": 0.075, "din": 2.2, "sac": 0.06},
	"yavuz": {"hp": 1250.0, "r": 0.5, "y": 0.0, "sp": 5.4, "dm": 7.0, "cr": 400, "far": 9.0, "yak": 4.0, "sil": "pompali", "n": 1, "ara": 0.0, "din": 1.25, "sac": 0.10},
	"drone": {"hp": 45.0, "r": 0.7, "y": 3.2, "sp": 5.5, "dm": 6.0, "cr": 20, "far": 11.0, "yak": 6.0, "din": 1.7},
	"pylon": {"hp": 200.0, "r": 1.3, "y": 2.0, "sp": 0.0, "dm": 0.0, "cr": 0, "far": 0.0, "yak": 0.0, "din": 99.0},
	"boss": {"hp": 2600.0, "r": 3.0, "y": 7.0, "sp": 3.0, "dm": 11.0, "cr": 0, "far": 15.0, "yak": 8.0, "din": 1.7}}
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
var itme := Vector3.ZERO
var n := 0
var evre := 0
var g := Node3D.new()
var mat: ShaderMaterial
var rotor: Array = []
var halka: Array = []
var km: MeshInstance3D
var cb: CharacterBody3D
var ins: Insan
var canli := true
var gp := Vector3.ZERO # gidilecek nokta
var kt := 0.0
var siper := false
var kac := 0 # yaylımda kalan atış
var ara := 0.0
var lazer: MeshInstance3D
var laz := 0.0
var yan := 1.0 if randf() < 0.5 else -1.0
var merkez := Vector3.ZERO
var gordu := false
var bk := randf() * 0.2
var atl := 0.0
var atly := Vector3.ZERO
func kur(oyun: Node, k: String, x: float, z: float, gor: bool, ac: bool) -> void:
	o = oyun
	tur = k
	d = T[k]
	hp = d.hp
	enb = hp
	gorev = gor
	acik = ac
	bek = randf_range(0.8, 2.0)
	position = Vector3(x, d.y, z)
	merkez = position
	gp = position
	add_child(g)
	var W: Dunya = o.W
	if d.has("sil"):
		ins = Insan.new()
		g.add_child(ins)
		ins.kur("asker%d" % (randi() % 2) if k == "asker" else k)
		ins.silah_tak(d.sil)
		ins.ozel("kenar", 1.0)
		if k == "agir":
			ins.scale = Vector3.ONE * 1.14
		if k == "yavuz":
			ins.scale = Vector3.ONE * 1.05
		if k == "nisanci":
			lazer = MeshInstance3D.new()
			var c := CylinderMesh.new()
			c.top_radius = 0.012
			c.bottom_radius = 0.012
			c.height = 1
			c.radial_segments = 4
			lazer.mesh = c
			lazer.material_override = o.lazm
			lazer.top_level = true
			lazer.visible = false
			lazer.layers = 2
			add_child(lazer)
	else:
		mat = W.govde()
		W.parca(k, mat, g)
	if k == "drone":
		for s in [-1, 1]:
			var r: MeshInstance3D = W.parca("rotor", mat, g, false)
			r.position = Vector3(s * 1.12, 0.78, 0)
			rotor.append(r)
		g.scale = Vector3.ONE * 0.72
	if k == "boss":
		for i in 3:
			halka.append(W.parca("ring%d" % i, mat, g))
		km = MeshInstance3D.new()
		var sm := SphereMesh.new()
		sm.radius = 3.0
		sm.height = 6.0
		km.mesh = sm
		km.material_override = W.huzme(2, Color(0.1, 0.8, 1.6), 0.35)
		km.layers = 2
		g.add_child(km)
		kalkan = true
	if d.sp > 0:
		cb = CharacterBody3D.new()
		var c := CollisionShape3D.new()
		var s := SphereShape3D.new()
		s.radius = 0.42 if ins else minf(d.r, 1.1) * 0.85
		c.shape = s
		cb.add_child(c)
		cb.collision_layer = 0
		cb.collision_mask = 1
		cb.motion_mode = CharacterBody3D.MOTION_MODE_FLOATING
		cb.top_level = true
		o.add_child(cb)
		cb.global_position = Vector3(x, 0.8 if ins else 1.4, z)
func _exit_tree() -> void:
	if cb:
		cb.queue_free()
func orta() -> Vector3:
	return ins.govde_n() if ins else position
# Işın bu düşmana değiyor mu? Kafa, gövde ve bacak ayrı ayrı denenir.
func isabet(a: Vector3, y: Vector3) -> Dictionary:
	if not ins:
		var m := position - a
		var u := m.dot(y)
		if u < 0 or (m - y * u).length() > d.r:
			return {}
		return {"u": u - sqrt(maxf(0.0, d.r * d.r - (m - y * u).length_squared())), "kafa": false, "e": self}
	var k := ins.scale.x
	if (position + Vector3(0, 0.9, 0) - a).cross(y).length() > 1.3 * k:
		return {}
	var kf := ins.kafa()
	var c := kf - a
	var u1 := c.dot(y)
	if u1 > 0 and (c - y * u1).length() < 0.165 * k:
		return {"u": u1 - 0.1, "kafa": true, "e": self}
	var gn := ins.govde_n()
	for q in [[gn + Vector3(0, 0.12, 0), gn - Vector3(0, 0.38, 0), 0.27 * k], [gn - Vector3(0, 0.38, 0), Vector3(position.x, 0.1, position.z), 0.22 * k]]:
		var z := Geometry3D.get_closest_points_between_segments(a, a + y * 200.0, q[0], q[1])
		if z[0].distance_to(z[1]) < q[2]:
			return {"u": a.distance_to(z[0]) - 0.15, "kafa": false, "e": self}
	return {}
func vuruldu(yon: Vector3, kafa: bool, g_: float) -> void:
	par = 1.0
	if not ins:
		return
	var y := ins.global_basis.inverse() * yon
	ins.sarsil += Vector2(clampf(y.x, -1, 1) * 0.5, -clampf(y.z, -1, 1) * 0.35 + (0.3 if kafa else 0.0)) * (0.35 if tur in ["agir", "yavuz"] else 1.0) * minf(1.6, g_)
	if not tur in ["agir", "yavuz"]:
		itme += Vector3(yon.x, 0, yon.z) * 1.1 * g_
		if randf() < 0.30 * g_:
			kac = 0
			bek = maxf(bek, 0.5)
	if tur == "yavuz" and atl <= 0 and randf() < 0.12:
		atl = 0.24
		atly = Vector3(yon.z, 0, -yon.x).normalized() * (1.0 if randf() < 0.5 else -1.0) * 15
		o.S.cal("atil", -4, 0.8)
func guncelle(dt: float) -> void:
	var P: Vector3 = o.P
	var dx := P.x - position.x
	var dz := P.z - position.z
	var m := maxf(0.01, Vector2(dx, dz).length())
	bek -= dt
	par = maxf(0, par - dt * 7)
	sersem = maxf(0, sersem - dt)
	atl -= dt
	if not acik and m < 24:
		acik = true
	if not gorev and m > (75.0 if acik else 130.0):
		o.sil(self)
		return
	visible = m < 170
	bk -= dt
	if bk <= 0:
		bk = 0.18
		gordu = m < 60 and o.gorur(position + Vector3(0, 1.5 if ins else 0.0, 0), P + Vector3(0, 1.3, 0))
	if ins:
		_insan(dt, P, m)
	else:
		_makine(dt, P, dx, dz, m)
func _git(hed: Vector3, hz: float, dt: float) -> void:
	var y := hed - position
	y.y = 0
	var w := Vector3.ZERO
	if y.length() > 0.35 and hz > 0:
		var f := y.normalized()
		# önü kapalıysa en yakın açık yöne sap
		for a in [0.0, 0.6 * yan, 1.1 * yan, -0.6 * yan, 1.6 * yan, -1.1 * yan, 2.3 * yan]:
			var q := f.rotated(Vector3.UP, a)
			var b := position + Vector3(0, 0.7, 0)
			if o.gorur(b, b + q * minf(2.2, y.length())):
				f = q
				break
		w = f * hz
	for f in o.dusmanlar:
		if f != self and f.ins:
			var a: Vector3 = position - f.position
			a.y = 0
			var l := a.length()
			if l < 1.2 and l > 0.01:
				w += a / l * 2.5
	if atl > 0:
		w = atly
	v = v.lerp(w, minf(1, dt * (20.0 if atl > 0 else 8.0)))
	itme = itme.lerp(Vector3.ZERO, minf(1, dt * 6))
	cb.velocity = (v + itme) * o.hk
	cb.move_and_slide()
	cb.global_position.y = 0.8
	position.x = cb.global_position.x
	position.z = cb.global_position.z
func _yer_sec(P: Vector3, m: float) -> void:
	kt = randf_range(2.2, 4.8)
	siper = false
	yan = -yan if randf() < 0.4 else yan
	if tur == "asker" and randf() < 0.75:
		var en := 1e9
		for s in o.W.K.siper:
			var q := Vector3(s[0], 0, s[1])
			var a := q.distance_to(position)
			var b := q.distance_to(P)
			if a > 16 or b < 5.5 or b > 25:
				continue
			var y := q + (q - P).normalized() * float(s[2])
			var dolu := false
			for f in o.dusmanlar:
				if f != self and f.gp.distance_to(y) < 1.6:
					dolu = true
			if not dolu and a + randf() * 5 < en:
				en = a
				gp = y
				siper = true
		if siper:
			kt = randf_range(5.0, 8.0)
			return
	var a := atan2(position.x - P.x, position.z - P.z) + yan * randf_range(0.35, 0.9)
	var r: float = randf_range(maxf(d.yak, 1.0), d.far) if m > d.yak else d.far
	if gorev and merkez.distance_to(P) > 60:
		r = 5.0
	gp = P + Vector3(sin(a), 0, cos(a)) * r
	if tur == "yavuz":
		gp = gp if gp.distance_to(merkez) < 26 else merkez
func _insan(dt: float, P: Vector3, m: float) -> void:
	kt -= dt
	var st := sersem > 0
	var hed := P + Vector3(0, 0.65 if o.mira.cok > 0.5 else 1.15, 0)
	var hz: float = d.sp
	if not acik:
		# nöbet: olduğu yerde ağır ağır dolaşır
		if kt <= 0:
			kt = randf_range(2.5, 6.0)
			gp = o.yakin(merkez, 0.5, 5.0)
		hz = 1.3
	elif tur == "kasap":
		gp = P
		hz = d.sp if m > 1.6 else 0.0
		if ins.savur > 0.0:
			hz = 2.0
	elif not gordu and m > 6 and not siper:
		gp = P # görmüyorsa ara
	elif kt <= 0 or (siper and gp.distance_to(P) < 4.0):
		_yer_sec(P, m)
	var uz := Vector2(gp.x - position.x, gp.z - position.z).length()
	var yerde := siper and uz < 0.6
	if st:
		hz = 0
	if yerde or (kac > 0 and tur != "yavuz") or laz > 0:
		hz *= 0.0 if yerde or laz > 0 else 0.35
	_git(gp, hz, dt)
	var h := v.length()
	# yön ve duruş
	var y := hed - (position + Vector3(0, 1.4, 0))
	var is_ := atan2(y.x, y.z) if acik and (gordu or m < 15) else (atan2(v.x, v.z) if h > 0.4 else g.rotation.y)
	if tur == "kasap" and h > 2:
		is_ = atan2(v.x, v.z)
	if not st:
		g.rotation.y = lerp_angle(g.rotation.y, is_, minf(1, dt * 9))
	ins.hiz = h
	ins.yonel = wrapf(atan2(v.x, v.z) - g.rotation.y, -PI, PI) if h > 0.3 else 0.0
	ins.nisan = 1.0 if acik and not st and (tur != "kasap" or m < 5) else 0.0
	ins.bak = Vector2(clampf(wrapf(atan2(y.x, y.z) - g.rotation.y, -PI, PI), -0.7, 0.7), atan2(y.y, Vector2(y.x, y.z).length())) if acik else Vector2.ZERO
	ins.cok = 1.0 if yerde and kac <= 0 and (bek > 0.35 or st) else 0.0
	ins.sersem = sersem
	if par > 0.0 or mat_v > 0.0:
		mat_v = par
		ins.ozel("vurus", par * 0.55)
	ins.guncelle(dt)
	if not acik or st or not canli:
		kac = 0
		laz = 0
		if lazer:
			lazer.visible = false
		return
	# saldırı
	if tur == "kasap":
		if ins.savur > 0.35 and ins.savur - dt * 2.6 <= 0.55 and n == 1:
			n = 0
			if m < 2.0 and o.P.y < 1.0:
				o.canver(d.dm, position)
				o.S.cal("yumruk", 0, 0.8)
		if m < 1.9 and bek <= 0:
			ins.savur = 1.0
			n = 1
			bek = d.din
			o.S.cal("atil", -6, 1.3)
		return
	if tur == "nisanci":
		if laz > 0:
			laz -= dt
			var a := ins.namlu()
			var u := (hed - a).normalized()
			if laz > 0.28:
				atly = u
			var r: Dictionary = o.isinla(a, a + atly * 90)
			var b: Vector3 = r.position if r else a + atly * 90
			o.cizgi(lazer, a, b)
			lazer.visible = laz > 0.28 or fmod(laz, 0.08) > 0.04
			if laz <= 0:
				lazer.visible = false
				bek = d.din * randf_range(0.8, 1.3)
				ins.tep = 1.0
				o.iz_ciz(a, b, Color(3, 0.4, 0.5), 2.2)
				o.parla(a, atly, 1.6)
				o.ses3("ates_rayli", position, -2)
				var gv: Vector3 = o.P + Vector3(0, 0.6 if o.mira.cok > 0.5 else 1.0, 0)
				if a.distance_to(gv) < a.distance_to(b) + 0.5 and (gv - a).cross(atly).length() < 0.5:
					o.canver(d.dm, position)
		elif bek <= 0 and gordu and m < 60:
			laz = 1.35
			o.ses3("hedef", position, -4)
		return
	if kac > 0:
		ara -= dt
		if ara <= 0:
			ara = d.ara
			kac -= 1
			_ates(hed)
			if kac <= 0:
				o.jeton = maxi(0, o.jeton - 1)
				bek = d.din * randf_range(0.7, 1.4)
	elif bek <= 0 and gordu and m < 45 and o.jeton < (2 if o.K.g < 3 else 3):
		kac = d.n
		o.jeton += 1
		ara = 0.28 if tur != "agir" else 0.7
		if tur == "agir":
			o.ses3("hedef", position, -8, 0.6)
	if tur == "yavuz":
		if atl <= -1.6 and randf() < dt * 0.8:
			atl = 0.24
			atly = Vector3(y.z, 0, -y.x).normalized() * yan * 16
			o.S.cal("atil", -4, 0.8)
		if evre < 2 and hp < enb * (0.66 - evre * 0.33):
			evre += 1
			o.H.telsiz([["yavuz", "Çocuklar, yanıma!" if evre == 1 else "Hâlâ ayaktayım lan!"]])
			for k in (["asker", "asker"] if evre == 1 else ["kasap", "asker"]):
				o.dogur(k, o.yakin(merkez, 12, 20), true, true)
			if evre == 2:
				ins.silah_tak("tufek")
				d = d.duplicate()
				d.n = 6
				d.ara = 0.09
				d.sac = 0.035
				d.dm = 5.0
var mat_v := 0.0
func _ates(hed: Vector3) -> void:
	var a := ins.namlu()
	var L := a.distance_to(hed)
	var y: Vector3 = (hed + o.hizv * L / 46.0 * 0.45 - a).normalized()
	ins.tep = 1.0
	o.parla(a, y, 1.0)
	var c: int = 7 if ins.sad == "pompali" else 1
	for i in c:
		var s: float = d.sac * (1.5 if kac > d.n - 2 and c == 1 else 1.0)
		o.mermi(a, (y + Vector3(randf_range(-s, s), randf_range(-s, s) * 0.6, randf_range(-s, s))).normalized(), 46.0, d.dm, position)
	o.ses3("ates_pompali" if c > 1 else "ates_dusman", position, 0 if c > 1 else -3, 0.75 if tur == "agir" else 1.0)
# ---- dron, direk, Bekçi
func _makine(dt: float, P: Vector3, dx: float, dz: float, m: float) -> void:
	var st := sersem > 0
	mat.set_shader_parameter("vurus", par * 0.35)
	mat.set_shader_parameter("isik_renk", Vector3(0.05, 0.3, 0.8) if st else Vector3.ONE)
	if acik and not st:
		g.rotation.y = lerp_angle(g.rotation.y, atan2(dx, dz), minf(1, dt * 5))
	var w := Vector3.ZERO
	if acik and not st and d.sp > 0 and m < 90:
		var s := 1.0 if sin(ph * 0.13 + d.r * 9) > 0 else -1.0
		var k: float = 1.0 if m > d.far else (-0.8 if m < d.yak else 0.0)
		w = Vector3(dx * k + dz * s * 0.55, 0, dz * k - dx * s * 0.55) / m * d.sp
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
		position.y = lerpf(position.y, 1.2 if st else 3.0 + sin(t * 2 + ph * 0.2) * 0.5, dt * 3)
		g.rotation.z = lerpf(g.rotation.z, 0.4 if st else 0.0, dt * 4)
		for r in rotor:
			r.rotation.y += dt * 30
	if halka:
		position.y = 6.4 + sin(t) * 0.7
		for i in 3:
			(halka[i] as Node3D).rotation += Vector3((0.5 + i * 0.25) * (1 if i % 2 else -1), 0.7 - i * 0.2, 0) * dt
		km.visible = kalkan
	if tur == "pylon":
		g.rotation.y += dt * 0.6
	if not acik or st or bek > 0 or d.dm <= 0 or m > 45:
		return
	var hed := P + Vector3(0, 1.0, 0)
	var y := (hed - position)
	var L := y.length()
	y /= L
	if tur == "boss":
		n += 1
		bek = 1.15 if hp < enb * 0.5 else 1.75
		if hp < enb * 0.5 and evre == 0:
			evre = 1
			kalkan = true
			o.direkler(3)
			for k in ["asker", "asker", "kasap"]:
				o.dogur(k, o.yakin(Vector3(120, 0, -120), 16, 26), true, true)
			o.H.telsiz([["deniz", "Abla, kalkanı yeniden kuruyor. Direkler!"], ["kaan", "Onu öldürüyorsun, farkında mısın?"]])
		match n % 3:
			0:
				o.darbe(position)
			1:
				for i in range(-3, 4):
					o.mermi(position + y * 2.5, y.rotated(Vector3.UP, i * 0.13), 24, d.dm, position)
			2:
				for i in 18:
					var a := i / 18.0 * TAU + n
					o.mermi(Vector3(position.x, 1.2, position.z), Vector3(sin(a), 0, cos(a)), 13, d.dm, position)
		o.S.cal("ates_rayli", -4, 0.6)
	elif gordu:
		bek = d.din * randf_range(0.8, 1.3)
		o.mermi(position + y * 0.6, (y + Vector3(randf_range(-0.04, 0.04), 0, randf_range(-0.04, 0.04))).normalized(), 34, d.dm, position)
		o.parla(position + y * 0.6, y, 0.7)
		o.ses3("ates_dusman", position, -6, 1.5)
	else:
		bek = 0.3
