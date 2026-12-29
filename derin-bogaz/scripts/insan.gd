class_name Insan extends Node3D
# İskeletli insan: yürüyüş, nişan (iki el silahta, IK), siper, vurulma tepkisi ve düşme fiziği. Hazır animasyon yok.
static var _K: Dictionary = {}
const EBE := {"head": "chest", "chest": "spine", "spine": "hips", "armL": "chest", "armR": "chest", "foreL": "armL", "foreR": "armR", "handL": "foreL", "handR": "foreR", "jaw": "head", "lid": "head"}
var sk := Skeleton3D.new()
var mi := MeshInstance3D.new()
var B := {}
var G := {}
var mats: Array = []
var ph := 0.0
var hiz := 0.0
var yonel := 0.0 # hareket yönü, gövdeye göre
var nisan := 0.0
var nk := 0.0
var bak := Vector2.ZERO
var yere := 1.0
var binis := 0.0
var dash := 0.0
var cok := 0.0 # siper
var ck := 0.0
var tep := 0.0 # geri tepme
var sarsil := Vector2.ZERO
var sersem := 0.0
var savur := 0.0 # yakın dövüş vuruşu 1 -> 0
var doldur := 0.0 # şarjör değişimi 1 -> 0
var t := randf() * 9.0
var egim := 0.0
var silah: MeshInstance3D
var sad := ""
var S: Dictionary = {}
var inis := 0.0
var konusma := 0.0
var kipir := 0.0
var bacak := Vector2.ONE
var bilek := 0.09
var avuc := Vector3.ZERO
var hy := 0.95
var son_y := 0.95
var _r := {}
static func kemikler() -> Dictionary:
	if _K.is_empty():
		_K = JSON.parse_string(FileAccess.get_file_as_string("res://assets/bake/insan.json"))
	return _K
func kur(ad: String, _yok: Variant = null) -> void:
	var D: Dictionary = kemikler()[ad]
	var kemik: Array = D.kemik
	add_child(sk)
	for b in kemik:
		B[b[0]] = sk.add_bone(b[0])
		G[b[0]] = Vector3(b[2], b[3], b[4])
		_r[b[0]] = Quaternion.IDENTITY
	for i in kemik.size():
		var b: Array = kemik[i]
		var p: Vector3 = G[b[0]]
		if int(b[1]) >= 0:
			sk.set_bone_parent(i, int(b[1]))
			p -= G[kemik[int(b[1])][0]]
		sk.set_bone_rest(i, Transform3D(Basis.IDENTITY, p))
		sk.set_bone_pose_position(i, p)
	hy = G.hips.y
	son_y = hy
	bacak = Vector2(G.thighL.distance_to(G.shinL), G.shinL.distance_to(G.footL))
	bilek = G.footL.y
	avuc = Vector3(D.avuc[0], D.avuc[1], D.avuc[2]) - G.handR
	mi.mesh = load("res://assets/bake/i_%s.res" % ad)
	sk.add_child(mi)
	mi.skin = sk.create_skin_from_rest_transforms()
	mi.skeleton = NodePath("..")
	mi.custom_aabb = AABB(Vector3(-1.6, -0.4, -1.6), Vector3(3.2, 2.8, 3.2))
	mi.lod_bias = 1.6
func ozel(k: String, v: Variant) -> void:
	# malzemeleri bu kişiye özgü kopyala ve parametre ver
	if mats.is_empty():
		for i in mi.mesh.get_surface_count():
			var m: ShaderMaterial = mi.mesh.surface_get_material(i).duplicate()
			mi.set_surface_override_material(i, m)
			mats.append(m)
	for m in mats:
		m.set_shader_parameter(k, v)
func silah_tak(ad: String) -> void:
	if not silah:
		silah = MeshInstance3D.new()
		sk.add_child(silah)
	sad = ad
	S = Veri.SILAH[ad]
	silah.mesh = load("res://assets/bake/x_%s.res" % S.model)
	silah.material_override = Dunya.silah_mat()
func r(b: String, x: float, y := 0.0, z := 0.0, k := 1.0) -> void:
	var q := Quaternion.from_euler(Vector3(x, y, z))
	_r[b] = q if k >= 1.0 else (_r[b] as Quaternion).slerp(q, k)
	sk.set_bone_pose_rotation(B[b], _r[b])
func kafa() -> Vector3:
	return (sk.global_transform * sk.get_bone_global_pose(B.head)) * Vector3(0, 0.12, 0.04)
func govde_n() -> Vector3:
	return (sk.global_transform * sk.get_bone_global_pose(B.chest)) * Vector3(0, 0.02, 0)
func namlu() -> Vector3:
	return silah.global_transform * (S.uc as Vector3)
func guncelle(dt: float) -> void:
	if not dp.is_empty():
		_dus(dt)
		return
	t += dt
	var k := 1.0 - exp(-dt * 14.0)
	var v := clampf(hiz / 6.0, 0.0, 1.3)
	kipir = lerpf(kipir, minf(v * 1.7, 1.0), k)
	ck = lerpf(ck, cok, 1.0 - exp(-dt * 9.0))
	nk = lerpf(nk, nisan, 1.0 - exp(-dt * 13.0))
	tep = maxf(0.0, tep - dt * 9.0)
	savur = maxf(0.0, savur - dt * 2.6)
	sersem = maxf(0.0, sersem - dt)
	sarsil = sarsil.lerp(Vector2.ZERO, 1.0 - exp(-dt * 8.0))
	inis = maxf(0.0, inis - dt * 4.0)
	var geri := absf(yonel) > 1.9
	var hyaw := wrapf(yonel + (PI if geri else 0.0), -PI, PI) if hiz > 0.4 else 0.0
	hyaw = clampf(hyaw, -1.15, 1.15) * 0.8
	ph += dt * (4.0 + hiz * 1.05) * (0.0 if hiz <= 0.3 else -1.0 if geri else 1.0)
	var s := sin(ph)
	var c := cos(ph)
	var nef := sin(t * 1.7)
	var kos := smoothstep(0.45, 1.0, v)
	if binis > 0.5:
		sk.set_bone_pose_position(0, sk.get_bone_pose_position(0).lerp(Vector3(0, 0.95, -0.42), k))
		r("hips", 0.18, 0, -egim * 0.3, k)
		r("spine", 0.24, 0, -egim * 0.2, k)
		r("chest", 0.16, 0, 0, k)
		r("head", -0.5 - bak.y * 0.3, clampf(bak.x, -0.9, 0.9), 0, k)
		for q in [["L", 1.0], ["R", -1.0]]:
			r("thigh" + q[0], -1.35, 0, q[1] * 0.3, k)
			r("shin" + q[0], 1.62, 0, 0, k)
			r("foot" + q[0], -0.1, 0, 0, k)
			_el(q[0], Vector3(q[1] * 0.27, 1.13, 0.2), Quaternion.from_euler(Vector3(-1.3, 0, 0)), Vector3(q[1] * 0.7, -0.6, -0.3), 1.0)
		if silah:
			silah.visible = nk > 0.4
			if nk > 0.4:
				_silah(dt)
		return
	var hv := 1.0 - yere
	var kb := 0.05 * kos + dash * 0.45 + ck * 0.12
	var mxy := 0.0
	var stil := clampf(nk * (1.0 - kos), 0.0, 1.0) # nişanda duruş: sol ayak önde
	for q in [["L", 1.0], ["R", -1.0]]:
		var a: float = s * q[1]
		var b: float = c * q[1]
		var th := -a * lerpf(0.46, 0.88, kos) * kipir - 0.10 * kos * kipir
		var sh := (maxf(0.0, b) * lerpf(0.75, 1.7, kos) + 0.10) * kipir + 0.05
		th += (1.0 - kipir) * stil * (-0.30 if q[1] > 0 else 0.16)
		sh += (1.0 - kipir) * stil * 0.22
		if hv > 0.5:
			th = -0.95 if q[1] > 0 else 0.2
			sh = 1.35 if q[1] > 0 else 0.7
		th = lerpf(th, (-1.45 if q[1] > 0 else -0.25) + th * 0.5 * kipir, ck)
		sh = lerpf(sh, (1.50 if q[1] > 0 else 1.75) + sh * 0.2 * kipir, ck)
		th -= inis * 0.5 + kb
		sh += inis * 0.9 + dash * 0.5
		r("thigh" + q[0], th, 0, q[1] * (0.02 + 0.05 * (1.0 - kipir) + 0.07 * ck), k)
		r("shin" + q[0], sh, 0, 0, k)
		var ax := (_r["thigh" + q[0]] as Quaternion).get_euler().x + kb
		var bx := ax + (_r["shin" + q[0]] as Quaternion).get_euler().x
		r("foot" + q[0], clampf(-bx * 0.75, -0.9, 0.6), 0, 0, k)
		mxy = maxf(mxy, bacak.x * cos(ax) + bacak.y * cos(bx) + bilek + maxf(0.0, bx) * 0.05)
	var fark: float = hy - G.thighL.y
	son_y = lerpf(son_y, mxy + fark + maxf(0.0, absf(s) - 0.6) * 0.09 * kos, 1.0 - exp(-dt * 22.0))
	sk.set_bone_pose_position(0, Vector3(s * 0.014 * v, son_y if yere > 0.5 else hy, 0))
	r("hips", kb, hyaw + s * 0.10 * kipir, c * 0.035 * kipir - egim, k)
	var sag := 0.30 * nk if silah and S.get("iki", false) else 0.0
	r("spine", 0.06 * kos + nef * 0.010 + inis * 0.25 - ck * 0.05 + sarsil.y * 0.4, -hyaw * 0.5 - s * 0.10 * kipir - sag * 0.4, 0, k)
	r("chest", 0.05 * kos + nef * 0.014 + sarsil.y * 0.6 + sersem * 0.25, -hyaw * 0.5 - s * 0.10 * kipir * (1.0 - nk) - sag * 0.6 + sarsil.x + savur * 0.9 * sin(savur * PI), 0, k)
	r("head", -0.12 * kos - bak.y * 0.5 * (1.0 - 0.4 * nk) + konusma * sin(t * 5.0) * 0.045 + sersem * 0.2 - kb * 0.6, clampf(bak.x, -0.9, 0.9) * (1.0 - nk) + s * 0.06 * kipir + sag, konusma * sin(t * 2.3) * 0.035 + nk * 0.06, k)
	r("jaw", konusma * (0.09 + 0.11 * sin(t * 17.0) * sin(t * 5.3)), 0, 0, 0.6)
	r("lid", 0.42 if fmod(t, 3.7) < 0.11 else 0.0, 0, 0, 0.8)
	for q in [["L", 1.0], ["R", -1.0]]:
		var a: float = s * q[1]
		r("arm" + q[0], a * lerpf(0.35, 0.8, kos) * kipir - 0.04 + hv * 0.3 - konusma * (0.30 + 0.22 * sin(t * 2.1 + q[1])) - sersem * 0.6, 0, q[1] * (0.02 + hv * 0.8 + 0.10 * kos), k)
		r("fore" + q[0], -0.15 - 1.2 * kos * kipir - konusma * (0.8 + 0.3 * sin(t * 2.7 + q[1] * 2.0)) - sersem * 0.8, 0, 0, k)
		r("hand" + q[0], 0, 0, 0, k)
	if silah:
		_silah(dt)
func _yer(b: String) -> Transform3D:
	return sk.get_bone_global_pose(B[b])
# silahı omuza yerleştir, iki eli de üstüne koy
func _silah(_dt: float) -> void:
	var g := _yer("chest")
	var dz := maxf(0.0, sin(doldur * PI)) if doldur > 0.0 else 0.0
	var p := bak.y - dz * 0.35 + tep * tep * 0.05 * float(S.tepme)
	var yx := clampf(bak.x, -1.3, 1.3)
	var d1 := Vector3(sin(yx) * cos(p), sin(p), cos(yx) * cos(p))
	var iki: bool = S.get("iki", false)
	var om := _yer("armR").origin
	var kaf := _yer("head").origin
	var p1: Vector3
	if iki:
		p1 = Vector3(lerpf(om.x, kaf.x, 0.36), lerpf(om.y, kaf.y, 0.42), om.z) + d1 * 0.27 - Vector3(0, 0.055, 0)
	else:
		p1 = Vector3(kaf.x - 0.03, lerpf(om.y, kaf.y, 0.55), om.z) + d1 * 0.50
	var d0 := Vector3(0.62, -0.62, 0.5).normalized() if iki else Vector3(0.05, -0.97, 0.22).normalized()
	var p0 := g * (Vector3(-0.10, -0.16, 0.25) if iki else Vector3(-0.23, -0.42, 0.13))
	if S.get("bicak", false):
		var w := sin(savur * PI)
		p1 = om + Vector3(0.10 + w * 0.35, 0.05 - w * 0.12, 0.38 + w * 0.2)
		d1 = Vector3(0.2 + w * 1.4, 0.9 - w * 1.5, 0.5 + w * 0.5).normalized()
	var u := nk if S.get("bicak", false) else smoothstep(0.0, 1.0, nk)
	var d := d0.slerp(d1, u).normalized()
	var po := p0.lerp(p1, u) - d * tep * 0.055 * float(S.tepme)
	var yan := d.cross(Vector3.UP if absf(d.y) < 0.95 else Vector3.BACK).normalized() # silahın sağı (-x)
	var ust := yan.cross(d).normalized()
	var bs := Basis(-yan, ust, d)
	silah.transform = Transform3D(bs, po)
	var hr := bs.get_rotation_quaternion() * Quaternion.from_euler(Vector3(-PI / 2 - 0.25, 0, 0))
	_el("R", po - hr * (avuc * 0.78 + Vector3(0.032, 0, 0)), hr, Vector3(-0.55, -0.8, -0.1), 1.0)
	if iki or nk > 0.5:
		var hb := bs * Basis(Vector3(0, -1, 0), Vector3(0, 0, -1), Vector3(1, 0, 0))
		var hl := hb.orthonormalized().get_rotation_quaternion() * Quaternion.from_euler(Vector3(0, 0, -0.35))
		var on: Vector3 = S.on
		if dz > 0.0:
			on = on.lerp(Vector3(0.05, -0.28, 0.0), dz)
		var am := Vector3(-avuc.x, avuc.y, avuc.z)
		_el("L", silah.transform * on - hl * (am * 0.75 + Vector3(-0.03, 0, 0)), hl, Vector3(0.5, -0.85, 0.1), 1.0 if iki else (nk - 0.5) * 2.0)
func _el(y: String, hed: Vector3, er: Quaternion, dirsek: Vector3, w: float) -> void:
	var g := _yer("chest")
	var gq := g.basis.get_rotation_quaternion()
	var o: Vector3 = g * (G["arm" + y] - G.chest)
	var a: Vector3 = G["fore" + y] - G["arm" + y]
	var b: Vector3 = G["hand" + y] - G["fore" + y]
	var L1 := a.length()
	var L2 := b.length()
	var d: Vector3 = hed - o
	var L: float = clampf(d.length(), 0.12, (L1 + L2) * 0.995)
	d = d.normalized()
	var x := (L1 * L1 - L2 * L2 + L * L) / (2.0 * L)
	var h := sqrt(maxf(0.0, L1 * L1 - x * x))
	var e: Vector3 = (dirsek - d * dirsek.dot(d)).normalized()
	var E: Vector3 = d * x + e * h
	var q1 := Quaternion((gq * a).normalized(), E.normalized()) * gq
	var q2 := Quaternion((q1 * b).normalized(), (d * L - E).normalized()) * q1
	for z in [["arm", gq.inverse() * q1], ["fore", q1.inverse() * q2], ["hand", q2.inverse() * er]]:
		var n: String = z[0] + y
		_r[n] = (_r[n] as Quaternion).slerp(z[1], w)
		sk.set_bone_pose_rotation(B[n], _r[n])
# ---- düşme fiziği (Verlet parçacıkları + çubuklar)
const NK := ["pelvis", "boyun", "tepe", "armL", "foreL", "handL", "armR", "foreR", "handR", "thighL", "shinL", "footL", "thighR", "shinR", "footR"]
const CB := [[0, 1], [0, 3], [0, 6], [1, 3], [1, 6], [3, 6], [9, 12], [0, 9], [0, 12], [3, 9], [6, 12], [3, 12], [6, 9], [1, 2], [3, 2], [6, 2], [3, 4], [4, 5], [6, 7], [7, 8], [9, 10], [10, 11], [12, 13], [13, 14]]
const EN := [[3, 5, 0.6], [6, 8, 0.6], [9, 11, 0.62], [12, 14, 0.62], [10, 13, 0.0], [0, 2, 0.85], [5, 0, 0.0], [8, 0, 0.0]]
var dp: PackedVector3Array = []
var de: PackedVector3Array = []
var dr: PackedVector3Array = []
var dl: Array[float] = []
var dt_ := 0.0
var duv := Callable()
func dur() -> void:
	dt_ = 99.0
func dusur(kuvvet: Vector3, nokta: Vector3, hizi: Vector3, isin: Callable) -> void:
	# kuvvet: dünya yönünde hız darbesi, nokta: isabet yeri
	duv = isin
	dr.clear()
	dp.clear()
	de.clear()
	var orta: Vector3 = (G.thighL + G.thighR) / 2
	for n in NK:
		var c: Vector3 = orta if n == "pelvis" else (G.armL + G.armR) / 2 if n == "boyun" else G.head + Vector3(0, 0.2, 0.02) if n == "tepe" else G[n]
		var kk: String = "hips" if n == "pelvis" else "chest" if n == "boyun" else "head" if n == "tepe" else n
		dr.append(c)
		dp.append(sk.get_bone_global_pose(B[kk]) * (c - G[kk]))
	var tb := global_basis.inverse()
	var kv := tb * kuvvet
	var nl := to_local(nokta)
	for i in dp.size():
		var y := clampf(1.0 - dp[i].distance_to(nl) / 0.75, 0.0, 1.0)
		de.append(dp[i] - (tb * hizi * 0.8 + kv * (0.30 + 1.0 * y)) / 60.0)
	dl.clear()
	for c in CB:
		dl.append(dr[c[0]].distance_to(dr[c[1]]))
	dt_ = 0.0
	_kalan = 0.0
var _kalan := 0.0
func _dus(dt: float) -> void:
	dt_ += dt
	if dt_ > 3.2:
		return
	_kalan += dt
	var n := 0
	while _kalan > 0.0 and n < 4:
		_kalan -= 1.0 / 60.0
		n += 1
		for i in dp.size():
			var v := (dp[i] - de[i]) * (0.985 if dp[i].y > 0.12 else 0.80)
			de[i] = dp[i]
			dp[i] += v + Vector3(0, -9.8 / 3600.0, 0)
		if dt_ < 1.6 and duv.is_valid():
			for i in [0, 2, 11]:
				if dp[i].distance_squared_to(de[i]) > 0.0006:
					var z: Dictionary = duv.call(to_global(de[i]), to_global(dp[i] + (dp[i] - de[i]).normalized() * 0.12))
					if z:
						var nn: Vector3 = global_basis.inverse() * z.normal
						dp[i] = to_local(z.position) + nn * 0.13
						de[i] = dp[i]
		for tur in 4:
			for j in CB.size():
				var a: int = CB[j][0]
				var b: int = CB[j][1]
				var d := dp[b] - dp[a]
				var l := d.length()
				if l > 0.0001:
					d *= (l - dl[j]) / l * 0.5
					dp[a] += d
					dp[b] -= d
			for q in EN:
				var d := dp[q[1]] - dp[q[0]]
				var l := d.length()
				var m: float = dr[q[0]].distance_to(dr[q[1]]) * q[2] if q[2] > 0.0 else 0.17
				if l < m and l > 0.0001:
					d *= (l - m) / l * 0.5
					dp[q[0]] += d
					dp[q[1]] -= d
			for i in dp.size():
				var yy := 0.10 if i < 4 or i == 6 or i == 9 or i == 12 else 0.05
				if dp[i].y < yy:
					dp[i].y = yy
	_dus_kemik()
func _eks(a: Vector3, b: Vector3) -> Basis:
	var y := a.normalized()
	var x := (b - y * b.dot(y)).normalized()
	return Basis(x, y, x.cross(y))
func _dus_kemik() -> void:
	var g := _eks(dp[1] - dp[0], dp[3] - dp[6]) * _eks(dr[1] - dr[0], dr[3] - dr[6]).inverse()
	var h := _eks(dp[1] - dp[0], dp[9] - dp[12]) * _eks(dr[1] - dr[0], dr[9] - dr[12]).inverse()
	var gq := g.get_rotation_quaternion()
	var hq := h.get_rotation_quaternion()
	var gl := {"hips": hq, "spine": hq.slerp(gq, 0.5), "chest": gq}
	gl["head"] = Quaternion((gq * (dr[2] - dr[1])).normalized(), (dp[2] - dp[1]).normalized()) * gq
	for q in [["armL", "foreL", "handL", 3, gq, "chest"], ["armR", "foreR", "handR", 6, gq, "chest"], ["thighL", "shinL", "footL", 9, hq, "hips"], ["thighR", "shinR", "footR", 12, hq, "hips"]]:
		var i: int = q[3]
		var q1 := Quaternion((q[4] * (dr[i + 1] - dr[i])).normalized(), (dp[i + 1] - dp[i]).normalized()) * (q[4] as Quaternion)
		var q2 := Quaternion((q1 * (dr[i + 2] - dr[i + 1])).normalized(), (dp[i + 2] - dp[i + 1]).normalized()) * q1
		sk.set_bone_pose_rotation(B[q[0]], (gl[q[5]] as Quaternion).inverse() * q1)
		sk.set_bone_pose_rotation(B[q[1]], q1.inverse() * q2)
	sk.set_bone_pose_position(0, dp[0] + hq * (G.hips - dr[0]))
	sk.set_bone_pose_rotation(B.hips, hq)
	sk.set_bone_pose_rotation(B.spine, hq.inverse() * gl.spine)
	sk.set_bone_pose_rotation(B.chest, (gl.spine as Quaternion).inverse() * gq)
	sk.set_bone_pose_rotation(B.head, gq.inverse() * gl.head)
	if silah:
		silah.transform = _yer("handR") * Transform3D(Basis(Vector3.RIGHT, 1.4), Vector3(0, -0.07, 0.02))
