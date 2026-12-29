extends Node
# Ekran görüntüsü ve uçtan uca görev denemesi (yalnız geliştirmede)
var o: Node
func bek(n: int) -> void:
	for i in n:
		await get_tree().process_frame
func cek(a: String) -> void:
	await bek(3)
	get_viewport().get_texture().get_image().save_png("/tmp/claude-0/s/452630705041/scratchpad/" + a + ".png")
func kos(oy: Node, k: String) -> void:
	o = oy
	await bek(5)
	if k == "a":
		await cek("g1")
		o.basla()
		await bek(6)
		o.H.konus(Veri.GOREV[0].adim[0].soz, func() -> void: pass)
		await bek(14)
		await cek("g2")
		o.H.ilerle()
		o.H.ilerle()
		await bek(24)
		await cek("g3")
		o.H.konus(Veri.GOREV[1].adim[0].soz, func() -> void: pass)
		await bek(24)
		await cek("g3b")
	elif k == "b":
		o.basla()
		o.P = Vector3(-122, 0, 66)
		o.yaw = 3.3
		o.H.cub = Vector2(0, -1)
		await bek(16)
		await cek("g4")
		o.H.cub = Vector2.ZERO
		o.P = Vector3(-120, 0, 0)
		o.yaw = 0.0
		o.pit = 0.0
		for q in [["guard", -121.8, 7.5], ["drone", -117.6, 8.5], ["heavy", -123.5, 12]]:
			var e: Node = o.dogur(q[0], Vector3(q[1], 0, q[2]), true, true)
			e.bek = 0.4
		await bek(8)
		o.atesli = true
		await bek(7)
		await cek("g5")
	elif k == "c":
		o.basla()
		o.K.g = 4
		o.adim = 1
		o.P = Vector3(120, 0, -98)
		o.yaw = PI
		o.pit = 0.05
		o.baslat()
		await bek(20)
		await cek("g6")
		while o.mod == "soz":
			o.H.ilerle()
			await bek(1)
		await bek(26)
		await cek("g7")
		for e in o.dusmanlar.duplicate():
			o.sil(e)
		o.K.g = 9
		o.P = Vector3(-34, 0, 14)
		o.H.dukkan()
		o.K.kredi = 500
		o.H.dukkan()
		await cek("g8")
		o.H.harita()
		await cek("g9")
	elif k == "dokun":
		o.basla()
		await bek(5)
		var p0: Vector3 = o.P
		dok(0, o.H.cubm, true)
		sur(0, o.H.cubm + Vector2(0, -80), Vector2(0, -80))
		await bek(20)
		print("yürüme m: ", snappedf(p0.distance_to(o.P), 0.1))
		dok(0, Vector2.ZERO, false)
		var y0: float = o.yaw
		dok(1, Vector2(900, 300), true)
		sur(1, Vector2(1000, 300), Vector2(100, 0))
		await bek(2)
		dok(1, Vector2(1000, 300), false)
		print("bakış farkı: ", snappedf(o.yaw - y0, 0.01))
		dok(2, o.H.btn["ates"][0], true)
		await bek(12)
		print("ateş ısısı: ", snappedf(o.isi, 0.1), " basılı: ", o.atesli)
		dok(2, o.H.btn["ates"][0], false)
		await bek(2)
		print("bırakınca: ", o.atesli)
		for q in ["zipla", "atil", "yanki", "motor"]:
			dok(3, o.H.btn[q][0], true)
			await bek(2)
			dok(3, o.H.btn[q][0], false)
			print(q, " -> y ", snappedf(o.P.y, 0.01), " atılma ", snappedf(o.atilb, 0.1), " yankı ", snappedf(o.yankib, 0.1), " motorda ", o.suruyor)
			await bek(12)
		dok(0, Vector2(200, 500), true)
		sur(0, Vector2(200, 400), Vector2(0, -100))
		await bek(30)
		print("motor hızı: ", snappedf(o.mh, 0.1))
		dok(0, Vector2(200, 400), false)
		dok(4, o.H.btn["dur"][0], true)
		dok(4, o.H.btn["dur"][0], false)
		await bek(2)
		print("duraklat: ", o.mod)
	elif k == "yuk":
		o.basla()
		for q in [[0, Vector3(-34, 0, 14), 1.3], [1, Vector3(-122, 0, 66), 3.3], [1, Vector3(12, 0, 0), 2.9], [2, Vector3(12, 0, 0), 2.9]]:
			o.W.kalite(q[0])
			o.P = q[1]
			o.yaw = q[2]
			await bek(4)
			var tb := Performance.get_monitor(Performance.RENDER_TOTAL_PRIMITIVES_IN_FRAME)
			print("kalite ", q[0], " üçgen ", int(tb), " çizim ", int(Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME)), " doku MB ", int(Performance.get_monitor(Performance.RENDER_TEXTURE_MEM_USED) / 1e6), " tampon MB ", int(Performance.get_monitor(Performance.RENDER_BUFFER_MEM_USED) / 1e6))
	else:
		await oyna()
	get_tree().quit()
func git(p: Vector3) -> void:
	o.P = o.yakin(p, 0.5, 2.0)
	await bek(2)
func oyna() -> void:
	o.basla()
	var son := -1
	var n := 0
	while o.K.g < 5 and n < 6000:
		n += 1
		o.hp = 9999.0
		o.olmez = 1.0
		var a: Dictionary = o.gor()
		var i: int = int(o.K.g) * 10 + o.adim
		if i != son:
			son = i
			print("adım ", o.K.g, ".", o.adim, " ", a.get("t"), " kare ", n)
		if o.mod == "soz":
			o.H.ilerle()
			await bek(1)
			continue
		if o.mod == "panel":
			for b in o.H.kap.find_children("*", "Button", true, false):
				b.pressed.emit()
				break
			continue
		await bek(1)
		if o.mod != "oyun" or o.gor().is_empty():
			continue
		if o.H.ist != null and o.H.ist[0] != "Klinik":
			o.bas("kullan")
			continue
		if a.t == "hack":
			o.G.s += 0.3
		if a.t in ["konus", "topla", "hack", "git", "karar", "yaris"] and o.hed != null and o.uz(o.hed.x, o.hed.z) > 2.5:
			await git(o.hed)
		if a.t in ["vur", "patron"] and o.dusmanlar:
			var e: Node = o.dusmanlar[0]
			for x in o.dusmanlar:
				if x.tur == "pylon":
					e = x
			if a.t == "patron" and not o.G.b.kalkan and is_instance_valid(o.G.b):
				e = o.G.b
			o.hasar(e, 60, e.position)
	print("SON görev=", o.K.g, " kredi=", o.K.kredi, " karar=", o.K.son, " kare=", n)

func dok(i: int, p: Vector2, b: bool) -> void:
	var e := InputEventScreenTouch.new()
	e.index = i
	e.position = get_viewport().get_final_transform() * p
	e.pressed = b
	Input.parse_input_event(e)
func sur(i: int, p: Vector2, r: Vector2) -> void:
	var e := InputEventScreenDrag.new()
	e.index = i
	e.position = get_viewport().get_final_transform() * p
	e.relative = get_viewport().get_final_transform().basis_xform(r)
	Input.parse_input_event(e)
