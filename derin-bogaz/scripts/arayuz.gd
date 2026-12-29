class_name Arayuz extends CanvasLayer
# Dokunmatik kumanda, göstergeler, diyaloglar, menüler
const MUR := Color("fff0d8")
const KOY := Color("080a14")
const MER := Color("ff2f5b")
const SU := Color("45c8ff")
const KEH := Color("ffb45a")
var o: Node
var baslik: Font = load("res://assets/title.ttf")
var yazi: Font = load("res://assets/body.ttf")
var ciz := Control.new()
var kap := Control.new()
var dl := Control.new()
var dk: Label
var ds: Label
var dj: Label
var perde := ColorRect.new()
var har: Texture2D = load("res://assets/gen/map.png")
var mini := ColorRect.new()
var mm: ShaderMaterial
var L := 0.0
var R := 1600.0
var A := 720.0
var du := ""
var dut := 0.0
var isabet := 0.0
var btn := {}
var par := {}
var cub := Vector2.ZERO
var cubm := Vector2.ZERO
var cubp := -1
var bakp := -1
var gor := ["", "", ""]
var ist: Variant = null
var hed: Variant = null
var pat := -1.0
var lines: Array = []
var li := 0
var lt := 0.0
var bitti: Callable
var menude := true
var isabet_tur := 0
var pata := "Bekçi"
var olaylar: Array = []
var tl: Array = []
var tlt := 0.0
var bol := ["", "", 0.0]
func telsiz(s: Array) -> void:
	if tl.is_empty():
		tlt = 0.0
	tl.append_array(s)
func olay(t: String, k: int, kafa: bool) -> void:
	olaylar.append([t, k, kafa, 2.6])
	if olaylar.size() > 4:
		olaylar.pop_front()
func bolum(a: String, b: String) -> void:
	bol = [a, b, 4.5]
const AD := {"ates": "Ateş", "zipla": "Zıpla", "atil": "Atıl", "yanki": "Yankı", "motor": "Motor", "nisan": "Nişan", "silah": "Silah", "doldur": "Doldur", "kullan": "Konuş", "dur": "Duraklat"}
func kur(oyun: Node) -> void:
	o = oyun
	process_mode = Node.PROCESS_MODE_ALWAYS
	perde.set_anchors_preset(Control.PRESET_FULL_RECT)
	perde.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var ps := Shader.new()
	ps.code = "shader_type canvas_item; uniform float y=0.; uniform float k=0.; void fragment(){vec2 d=UV-.5; float r=dot(d,d); vec3 c=mix(vec3(0.),vec3(.85,.14,.07),step(.01,y)); float a=max(r*.95-.08,0.); a=mix(a,smoothstep(.06,.5,r)*.95,y); COLOR=mix(vec4(c,a),vec4(0.,0.,0.,1.),k);}"
	var pm := ShaderMaterial.new()
	pm.shader = ps
	perde.material = pm
	add_child(perde)
	ciz.set_anchors_preset(Control.PRESET_FULL_RECT)
	ciz.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(ciz)
	ciz.draw.connect(_ciz)
	mini.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var ms := Shader.new()
	ms.code = "shader_type canvas_item; uniform sampler2D h:filter_linear_mipmap; uniform vec2 m; uniform float a; uniform float z=.16; void fragment(){vec2 p=(UV-.5)*z; float c=cos(a),s=sin(a); vec2 q=m+vec2(p.x*c-p.y*s,p.x*s+p.y*c); float r=length(UV-.5); vec3 k=texture(h,clamp(q,0.,1.)).rgb; k=mix(k,vec3(1.,.94,.85),smoothstep(.47,.48,r)*.8); COLOR=vec4(k,.92*smoothstep(.5,.49,r));}"
	mm = ShaderMaterial.new()
	mm.shader = ms
	mm.set_shader_parameter("h", har)
	mini.material = mm
	add_child(mini)
	move_child(mini, 1)
	dl.set_anchors_preset(Control.PRESET_FULL_RECT)
	dl.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(dl)
	var gr := TextureRect.new()
	var gt := GradientTexture2D.new()
	var gd := Gradient.new()
	gd.set_color(0, Color(0.012, 0.016, 0.04, 0))
	gd.set_color(1, Color(0.012, 0.016, 0.04, 0.95))
	gt.gradient = gd
	gt.fill_to = Vector2(0, 1)
	gr.texture = gt
	gr.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	gr.mouse_filter = Control.MOUSE_FILTER_IGNORE
	gr.set_anchors_preset(Control.PRESET_FULL_RECT)
	gr.anchor_top = 0.5
	dl.add_child(gr)
	dk = etiket("", 26, KEH, true)
	ds = etiket("", 32, MUR)
	dj = etiket("Devam etmek için dokun", 20, Color(MUR, 0.7))
	for l in [dk, ds, dj]:
		dl.add_child(l)
	ds.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	dl.visible = false
	kap.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(kap)
	kap.mouse_filter = Control.MOUSE_FILTER_IGNORE
	get_viewport().size_changed.connect(yerles)
	yerles()
func etiket(t: String, b: int, c := MUR, bas := false) -> Label:
	var l := Label.new()
	l.text = t
	l.add_theme_font_size_override("font_size", b)
	l.add_theme_color_override("font_color", c)
	l.add_theme_font_override("font", baslik if bas else yazi)
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return l
func yerles() -> void:
	var s := ciz.get_viewport_rect().size
	var ek := Vector2(DisplayServer.screen_get_size())
	var gu := DisplayServer.get_display_safe_area()
	var k := s.x / maxf(1.0, get_window().size.x)
	var bl := 0.0
	var br := 0.0
	if OS.has_feature("mobile"):
		bl = gu.position.x * k
		br = maxf(0, ek.x - gu.end.x) * k
	L = bl + 26
	R = s.x - br - 26
	A = s.y
	btn = {"ates": [Vector2(R - 92, A - 150), 72], "zipla": [Vector2(R - 48, A - 290), 46], "atil": [Vector2(R - 222, A - 82), 50], "yanki": [Vector2(R - 212, A - 212), 50], "nisan": [Vector2(R - 150, A - 330), 42], "motor": [Vector2(R - 340, A - 66), 46], "kullan": [Vector2(R - 350, A - 200), 52], "dur": [Vector2(R - 212, 44), 28], "doldur": [Vector2(R - 258, A - 330), 34], "silah": [Vector2(L + 420, A - 58), 62]}
	mini.size = Vector2(158, 158)
	mini.position = Vector2(R - 158, 18)
	dk.position = Vector2(s.x * 0.16, A - 196)
	ds.position = Vector2(s.x * 0.16, A - 152)
	ds.size = Vector2(s.x * 0.68, 90)
	dj.position = Vector2(s.x * 0.16, A - 44)
	cubm = Vector2(L + 130, A - 150)
func duyur(t: String, s := 3.0) -> void:
	du = t
	dut = s
func _input(e: InputEvent) -> void:
	if e is InputEventScreenTouch:
		if o.mod == "soz":
			if e.pressed:
				ilerle()
				get_viewport().set_input_as_handled()
			return
		if o.mod != "oyun":
			return
		if e.pressed:
			for k in btn:
				if k == "kullan" and ist == null:
					continue
				if (Rect2(btn[k][0] - Vector2(110, 46), Vector2(220, 92)).has_point(e.position) if k == "silah" else e.position.distance_to(btn[k][0]) < btn[k][1] + 12):
					par[e.index] = k
					o.bas(k)
					if k in ["ates", "nisan"]:
						bakp = e.index
				if par.has(e.index):
					return
			if e.position.x < R * 0.42 and cubp < 0:
				cubp = e.index
				cubm = Vector2(clampf(e.position.x, L + 90, R * 0.4), clampf(e.position.y, 160, A - 90))
				cub = Vector2.ZERO
			elif bakp < 0 or not par.has(bakp):
				bakp = e.index
		else:
			birak(e.index)
	elif e is InputEventScreenDrag and o.mod == "oyun":
		if e.index == cubp:
			cub = ((e.position - cubm) / 84.0).limit_length(1.0)
		elif e.index == bakp or par.has(e.index):
			o.bakis(e.relative)
func birak(i: int) -> void:
	if par.has(i):
		o.kaldir(par[i])
		par.erase(i)
	if i == cubp:
		cubp = -1
		cub = Vector2.ZERO
		cubm = Vector2(L + 130, A - 150)
	if i == bakp:
		bakp = -1
func hepsini_birak() -> void:
	for i in par.keys():
		birak(i)
	birak(cubp)
	bakp = -1
func konus(s: Array, b: Callable) -> void:
	hepsini_birak()
	lines = s
	li = 0
	lt = 0
	bitti = b
	o.mod = "soz"
	dl.visible = true
	_satir()
func _satir() -> void:
	dk.text = Veri.KIM[lines[li][0]][0]
	dk.add_theme_color_override("font_color", Veri.KIM[lines[li][0]][1])
	ds.text = lines[li][1]
	ds.visible_characters = 0
	lt = 0
func ilerle() -> void:
	if ds.visible_characters < ds.text.length():
		lt = 999
		return
	li += 1
	o.S.cal("arayuz", -6)
	if li < lines.size():
		_satir()
	else:
		dl.visible = false
		o.mod = "oyun"
		bitti.call()
func _process(dt: float) -> void:
	if bol[2] <= 0:
		dut -= dt
	isabet = maxf(0, isabet - dt * 4)
	for q in olaylar.duplicate():
		q[3] -= dt
		if q[3] <= 0:
			olaylar.erase(q)
	if o.mod == "oyun":
		bol[2] = float(bol[2]) - dt
		if tl:
			tlt -= dt
			if tlt <= -900.0 or tlt <= 0:
				if tls:
					tl.pop_front()
					tls = false
				if tl and tlt <= 0:
					tls = true
					tlt = 1.4 + tl[0][1].length() * 0.055
					o.S.cal("konus", -4)
	ciz.queue_redraw()
	mini.visible = o.mod == "oyun"
	if nkc:
		nkc.visible = mini.visible
	if mini.visible:
		mm.set_shader_parameter("m", Vector2(o.P.x + 240, o.P.z + 240) / 480.0)
		mm.set_shader_parameter("a", PI - o.yaw)
	if dl.visible:
		var e := ds.visible_characters
		lt += dt * 46
		ds.visible_characters = mini_i(int(lt), ds.text.length())
		if ds.visible_characters / 3 != e / 3:
			o.S.cal("konus", -8, 1.4 if lines[li][0] in ["mira", "defne"] else 0.9)
	perde.material.set_shader_parameter("y", o.yara)
	perde.material.set_shader_parameter("k", 0.72 if kap.get_child_count() > 0 and o.mod == "panel" else 0.0)
var tls := false
func mini_i(a: int, b: int) -> int:
	return a if a < b else b
func yz(p: Vector2, t: String, b: int, c := MUR, h := HORIZONTAL_ALIGNMENT_LEFT, g := -1.0, f: Font = null) -> void:
	var ft := f if f else yazi
	ciz.draw_string_outline(ft, p, t, h, g, b, 6, Color(0.01, 0.05, 0.06, 0.55))
	ciz.draw_string(ft, p, t, h, g, b, c)
func cubuk(p: Vector2, w: float, h: float, v: float, c: Color) -> void:
	var sb := StyleBoxFlat.new()
	sb.set_corner_radius_all(int(h / 2))
	sb.bg_color = Color(0.012, 0.016, 0.04, 0.62)
	ciz.draw_style_box(sb, Rect2(p, Vector2(w, h)))
	if v > 0.02:
		var s2 := sb.duplicate()
		s2.bg_color = c
		ciz.draw_style_box(s2, Rect2(p, Vector2(maxf(h, w * clampf(v, 0, 1)), h)))
func simge(k: String, c: Vector2, r: float, col: Color) -> void:
	var u := r * 0.42
	var w := maxf(3.0, r * 0.075)
	var x := func(a: float, b: float) -> Vector2: return c + Vector2(a, b) * u
	match k:
		"ates":
			for i in 3: # üç mermi
				var bx := -0.72 + i * 0.72
				ciz.draw_colored_polygon([x.call(bx - 0.24, -0.25), x.call(bx - 0.17, -0.68), x.call(bx, -1.0), x.call(bx + 0.17, -0.68), x.call(bx + 0.24, -0.25)], col)
				ciz.draw_rect(Rect2(x.call(bx - 0.24, -0.12), Vector2(0.48, 1.05) * u), col)
		"zipla":
			ciz.draw_polyline([x.call(-0.8, 0.1), x.call(0, -0.8), x.call(0.8, 0.1)], col, w, true)
			ciz.draw_polyline([x.call(-0.8, 0.8), x.call(0, -0.1), x.call(0.8, 0.8)], col, w, true)
		"atil":
			for i in 3:
				ciz.draw_polyline([x.call(-1 + i * 0.7, -0.7), x.call(-0.4 + i * 0.7, 0), x.call(-1 + i * 0.7, 0.7)], col, w, true)
		"yanki":
			for i in 3:
				ciz.draw_arc(c, u * (0.3 + i * 0.42), 0, TAU, 32, col, w * (1.1 - i * 0.2), true)
		"nisan":
			ciz.draw_arc(c, u * 0.7, 0, TAU, 28, col, w, true)
			for a in 4:
				var d := Vector2.RIGHT.rotated(a * PI / 2) * u
				ciz.draw_line(c + d * 0.45, c + d * 1.1, col, w, true)
		"doldur":
			ciz.draw_arc(c, u * 0.85, -PI * 0.35, PI * 1.35, 28, col, w * 1.2, true)
			ciz.draw_colored_polygon([x.call(-0.15, -1.25), x.call(0.75, -0.75), x.call(-0.1, -0.25)], col)
		"motor":
			ciz.draw_colored_polygon([x.call(-1.2, -0.1), x.call(-0.4, -0.35), x.call(0.5, -0.4), x.call(1.3, -0.85), x.call(0.9, 0.15), x.call(0.2, 0.4), x.call(-0.8, 0.35)], col)
			ciz.draw_line(x.call(-0.8, 0.8), x.call(0.6, 0.8), col, w, true)
		"dur":
			for s in [-1, 1]:
				ciz.draw_line(x.call(s * 0.4, -0.7), x.call(s * 0.4, 0.7), col, w * 1.5, true)
func _ciz() -> void:
	if o.mod != "oyun":
		return
	var s := ciz.size
	yz(Vector2(L, 48), gor[0], 27, KEH, HORIZONTAL_ALIGNMENT_LEFT, -1, baslik)
	yz(Vector2(L, 82), gor[1], 24)
	if gor[2] != "":
		yz(Vector2(L, 122), gor[2], 30, SU, HORIZONTAL_ALIGNMENT_LEFT, -1, baslik)
	# can ve silah paneli
	var hx := s.x * 0.5 - 150
	var u: float = clampf(o.hp / o.enhp(), 0, 1)
	for i in 10:
		var x := hx + i * 30
		ciz.draw_colored_polygon([Vector2(x + 6, A - 40), Vector2(x + 32, A - 40), Vector2(x + 26, A - 24), Vector2(x, A - 24)], Color(0.03, 0.04, 0.09, 0.6))
		var v := clampf(u * 10 - i, 0, 1)
		if v > 0:
			ciz.draw_colored_polygon([Vector2(x + 6, A - 40), Vector2(x + 6 + 26 * v, A - 40), Vector2(x + 26 * v, A - 24), Vector2(x, A - 24)], Color("ff3322") if u < 0.3 else MUR)
	yz(Vector2(hx, A - 48), "%d" % ceili(maxf(0, o.hp)), 22)
	yz(Vector2(hx, A - 48), "%d kredi" % o.K.kredi, 18, KEH, HORIZONTAL_ALIGNMENT_RIGHT, 304)
	var Q: Dictionary = Veri.SILAH[o.sil_]
	var wp: Vector2 = btn.silah[0]
	var ps := StyleBoxFlat.new()
	ps.bg_color = Color(0.03, 0.04, 0.09, 0.62)
	ps.set_corner_radius_all(14)
	ciz.draw_style_box(ps, Rect2(wp - Vector2(110, 40), Vector2(220, 80)))
	yz(wp + Vector2(-94, -10), Q.ad, 22, KEH, HORIZONTAL_ALIGNMENT_LEFT, -1, baslik)
	yz(wp + Vector2(-94, 20), Q.tur, 17, Color(MUR, 0.75))
	var mk := int(o.mermi_[o.sil_])
	yz(wp + Vector2(10, 14), "%d" % mk, 42, MER if mk <= o.sarj(o.sil_) * 0.25 else MUR, HORIZONTAL_ALIGNMENT_RIGHT, 86, baslik)
	if o.K.sil.size() > 1:
		for i in o.K.sil.size():
			ciz.draw_circle(wp + Vector2(-88 + i * 14, 31), 4 if o.K.sil[i] == o.sil_ else 2.5, SU if o.K.sil[i] == o.sil_ else Color(MUR, 0.5))
	if o.dolt > 0:
		var du_: float = 1.0 - o.dolt / (float(Q.dol) * (1.0 - 0.15 * o.sv("isi")))
		ciz.draw_arc(s * 0.5, 34, -PI / 2, -PI / 2 + TAU * du_, 40, KEH, 4, true)
	if pat >= 0:
		yz(Vector2(s.x * 0.5 - 250, 40), pata, 26, MUR, HORIZONTAL_ALIGNMENT_CENTER, 500, baslik)
		cubuk(Vector2(s.x * 0.5 - 250, 52), 500, 14, pat, MER)
	# nişangâh: saçılmayla açılır
	var c := s * 0.5
	var ac: bool = o.kilit != null
	var cc := MER if ac else Color(MUR, 0.9)
	var g: float = 9.0 + o.acilma * 16.0 + minf(8.0, o.hizv.length() * 0.8) + (10.0 if o.sil_ == "pompali" else 0.0) - (5.0 if o.nisan else 0.0)
	for i in 4:
		var d := Vector2.RIGHT.rotated(i * PI / 2)
		ciz.draw_line(c + d * g, c + d * (g + 10), Color(0, 0, 0, 0.5), 5, true)
		ciz.draw_line(c + d * g, c + d * (g + 10), cc, 2.6, true)
	ciz.draw_circle(c, 2.2, cc)
	if isabet > 0:
		var ic: Color = [Color.WHITE, KEH, MER][isabet_tur]
		var iu := 14.0 + (1.0 - isabet) * 6.0 + isabet_tur * 3.0
		for i in 4:
			var d := Vector2.ONE.normalized().rotated(i * PI / 2)
			ciz.draw_line(c + d * iu, c + d * (iu + 11 + isabet_tur * 3), Color(ic, minf(1, isabet * 2)), 3.4, true)
	var kam: Camera3D = o.kam
	for q in o.sayi:
		if not kam.is_position_behind(q[0]):
			var pp := kam.unproject_position(q[0])
			yz(pp - Vector2(40, 0), q[1], 30 if q[2] else 22, Color(KEH if q[2] else MUR, minf(1, q[3] * 3)), HORIZONTAL_ALIGNMENT_CENTER, 80, baslik)
	# vurulduğun yön
	for q in o.yonv:
		var f3: Vector3 = q[0] - o.P
		var aa: float = atan2(f3.x, f3.z) - o.yaw
		var an := -PI / 2 - aa
		ciz.draw_arc(c, 150, an - 0.28, an + 0.28, 18, Color(1.0, 0.12, 0.18, minf(1.0, q[1])), 9, true)
	for i in olaylar.size():
		var q: Array = olaylar[i]
		var oa := minf(1, q[3] * 2)
		yz(Vector2(s.x * 0.5 + 70, A * 0.5 + 60 + i * 28), q[0], 21, Color(KEH if q[2] else MUR, oa))
		yz(Vector2(s.x * 0.5 + 70, A * 0.5 + 60 + i * 28), "+%d" % q[1], 21, Color(SU, oa), HORIZONTAL_ALIGNMENT_RIGHT, 290)
	if tl and tls:
		var kk: Array = Veri.KIM[tl[0][0]]
		var tw := minf(s.x * 0.52, 820)
		var tx := s.x * 0.5 - tw / 2
		var gen := yazi.get_multiline_string_size(tl[0][1], HORIZONTAL_ALIGNMENT_CENTER, tw - 40, 23)
		ps.bg_color.a = 0.72
		ciz.draw_style_box(ps, Rect2(tx, A - 168 - gen.y, tw, gen.y + 52))
		yz(Vector2(tx, A - 142 - gen.y), kk[0], 19, kk[1], HORIZONTAL_ALIGNMENT_CENTER, tw, baslik)
		ciz.draw_multiline_string(yazi, Vector2(tx + 20, A - 114 - gen.y), tl[0][1], HORIZONTAL_ALIGNMENT_CENTER, tw - 40, 23, -1, MUR)
	if bol[2] > 0:
		var ba := minf(1, minf(bol[2], (4.5 - bol[2]) * 2))
		yz(Vector2(0, A * 0.30), bol[0], 24, Color(KEH, ba), HORIZONTAL_ALIGNMENT_CENTER, s.x)
		yz(Vector2(0, A * 0.30 + 74), bol[1], 76, Color(MUR, ba), HORIZONTAL_ALIGNMENT_CENTER, s.x, baslik)
	if hed != null:
		var h3: Vector3 = hed
		var k: Camera3D = o.kam
		var p := k.unproject_position(h3 + Vector3(0, 3, 0))
		if k.is_position_behind(h3 + Vector3(0, 3, 0)):
			p = Vector2(L + 60 if p.x > c.x else R - 60, A * 0.55)
		p = Vector2(clampf(p.x, L + 60, R - 60), clampf(p.y, 160, A * 0.62))
		var m: float = Vector2(h3.x - o.P.x, h3.z - o.P.z).length()
		if m > 5:
			ciz.draw_circle(p, 9, KEH)
			ciz.draw_colored_polygon([p + Vector2(-8, 4), p + Vector2(8, 4), p + Vector2(0, 20)], KEH)
			ciz.draw_circle(p, 3.5, KOY)
			yz(p + Vector2(-60, 40), "%d m" % m, 19, MUR, HORIZONTAL_ALIGNMENT_CENTER, 120)
	var mc := mini.position + mini.size / 2
	var nk := func(x: float, z: float, col: Color, r: float) -> void: var d := (Vector2(x - o.P.x, z - o.P.z) / 480.0 / 0.16 * 158).rotated(-(PI - o.yaw)); ciz_nk.append([mc + d.limit_length(72), col, r])
	ciz_nk.clear()
	nk.call(-36, 34, SU, 4)
	if not o.suruyor:
		nk.call(o.mp.x, o.mp.z, Color("9fd0c8"), 4)
	for e in o.dusmanlar:
		if e.acik:
			nk.call(e.position.x, e.position.z, Color("ff4a2d"), 4)
	for i in o.aniyer.size():
		if not (float(i) in o.K.ani) and not (i in o.K.ani) and o.aniyer[i].distance_to(o.P) < 45:
			nk.call(o.aniyer[i].x, o.aniyer[i].z, SU, 3)
	if hed != null:
		nk.call(hed.x, hed.z, KEH, 6)
	if dut > 0 and bol[2] <= 0:
		var ka := minf(1, dut * 2)
		var ts := 28 if du.length() < 48 else 23
		ciz.draw_multiline_string_outline(baslik, Vector2(s.x * 0.2, A * 0.20), du, HORIZONTAL_ALIGNMENT_CENTER, s.x * 0.6, ts, -1, 7, Color(0.01, 0.05, 0.06, 0.6 * ka))
		ciz.draw_multiline_string(baslik, Vector2(s.x * 0.2, A * 0.20), du, HORIZONTAL_ALIGNMENT_CENTER, s.x * 0.6, ts, -1, Color(MUR, ka))
	ciz.draw_circle(cubm, 84, Color(0.02, 0.09, 0.1, 0.32))
	ciz.draw_arc(cubm, 84, 0, TAU, 48, Color(MUR, 0.35), 2.5, true)
	ciz.draw_circle(cubm + cub * 58, 34, Color(MUR, 0.72))
	for k in btn:
		if k == "silah" or (k == "kullan" and ist == null):
			continue
		var p: Vector2 = btn[k][0]
		var r: float = btn[k][1]
		var on: bool = k in par.values() or (k == "nisan" and o.nisan) or (k == "motor" and o.suruyor)
		var zc := Color(MER, 0.8) if k == "ates" else Color(0.03, 0.04, 0.09, 0.55)
		if k == "kullan":
			zc = Color(KEH, 0.95)
		if on:
			zc = Color(MUR, 0.85)
		ciz.draw_circle(p, r, zc, true, -1, true)
		ciz.draw_arc(p, r, 0, TAU, 48, Color(MUR, 0.4), 2.2, true)
		var dol: float = 1.0
		if k == "atil":
			dol = 1.0 - o.atilb / o.atilt()
		if k == "yanki":
			dol = 1.0 - o.yankib / o.yankit()
		if dol < 1:
			ciz.draw_arc(p, r - 5, -PI / 2, -PI / 2 + TAU * dol, 40, SU, 5, true)
		if k == "kullan":
			yz(p + Vector2(-r, 7), ist[0], 21, KOY, HORIZONTAL_ALIGNMENT_CENTER, r * 2)
		else:
			simge(k, p, r, KOY if on else Color(MUR, 1.0 if dol >= 1 else 0.45))
	call_deferred("_mini_nk")
var ciz_nk: Array = []
var nkc: Control
func _mini_nk() -> void:
	if not nkc:
		nkc = Control.new()
		nkc.mouse_filter = Control.MOUSE_FILTER_IGNORE
		add_child(nkc)
		move_child(nkc, 2)
		nkc.draw.connect(func() -> void:
			if o.mod != "oyun":
				return
			for q in ciz_nk:
				nkc.draw_circle(q[0], q[2] + 1.5, KOY)
				nkc.draw_circle(q[0], q[2], q[1])
			var c := mini.position + mini.size / 2
			nkc.draw_colored_polygon([c + Vector2(0, -10), c + Vector2(7, 8), c + Vector2(0, 4), c + Vector2(-7, 8)], Color.WHITE))
	nkc.queue_redraw()
# ---- menüler
func dugme(t: String, f: Callable, ana := false, acik := true) -> Button:
	var b := Button.new()
	b.text = t
	b.disabled = not acik
	b.focus_mode = Control.FOCUS_NONE
	b.custom_minimum_size = Vector2(0, 66)
	b.add_theme_font_size_override("font_size", 25)
	b.add_theme_font_override("font", yazi)
	for q in [["normal", MER if ana else Color(0.10, 0.12, 0.24, 0.95)], ["hover", MER.lightened(0.1) if ana else Color(0.15, 0.18, 0.34, 1)], ["pressed", KEH], ["disabled", Color(0.08, 0.09, 0.16, 0.6)]]:
		var s := StyleBoxFlat.new()
		s.bg_color = q[1]
		s.set_corner_radius_all(33)
		s.content_margin_left = 34
		s.content_margin_right = 34
		b.add_theme_stylebox_override(q[0], s)
	for q in ["font_color", "font_hover_color", "font_pressed_color"]:
		b.add_theme_color_override(q, KOY if ana or q == "font_pressed_color" else MUR)
	b.pressed.connect(func() -> void: o.S.cal("arayuz", -4); f.call())
	return b
func temizle() -> void:
	for c in kap.get_children():
		kap.remove_child(c)
		c.queue_free()
func panel(bas: String, met: String, dg: Array, orta: Control = null) -> void:
	temizle()
	hepsini_birak()
	o.mod = "panel"
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 16)
	v.set_anchors_preset(Control.PRESET_CENTER)
	v.grow_horizontal = Control.GROW_DIRECTION_BOTH
	v.grow_vertical = Control.GROW_DIRECTION_BOTH
	v.custom_minimum_size.x = 980
	kap.add_child(v)
	v.add_child(etiket(bas, 46, MUR, true))
	if met != "":
		var l := etiket(met, 24)
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		l.custom_minimum_size.x = 980
		v.add_child(l)
	if orta:
		v.add_child(orta)
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", 14)
	v.add_child(h)
	for i in dg.size():
		h.add_child(dugme(dg[i][0], dg[i][1], i == 0))
func ana() -> void:
	temizle()
	o.mod = "menu"
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 14)
	v.position = Vector2(L + 40, 0)
	v.anchor_top = 1
	v.anchor_bottom = 1
	v.grow_vertical = Control.GROW_DIRECTION_BEGIN
	v.offset_bottom = -48
	v.offset_left = L + 40
	kap.add_child(v)
	var b := etiket("Derin Boğaz", 118, MUR, true)
	b.add_theme_constant_override("outline_size", 0)
	v.add_child(b)
	v.add_child(etiket("Yıl 3077. Kardeşinin tabutu boş çıktı. Sen Mira'sın, eski bir tetikçi.", 25))
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", 14)
	v.add_child(h)
	var var_: bool = o.K.g > 0 or o.K.ani.size() > 0 or o.basladi
	h.add_child(dugme("Sürdür" if var_ else "Oyna", o.basla, true))
	if var_:
		h.add_child(dugme("Baştan başla", func() -> void: panel("Baştan başla", "Kaydın silinecek. Geri dönüşü yok.", [["Vazgeç", ana], ["Sil ve başla", o.sifirla]])))
	h.add_child(dugme("Ayarlar", ayar.bind(ana)))
func ayar(geri: Callable) -> void:
	var a := HBoxContainer.new()
	a.add_theme_constant_override("separation", 12)
	var ad := ["Akıcı", "Dengeli", "Yüksek"]
	for i in 3:
		a.add_child(dugme(ad[i], func() -> void: o.K.kalite = i; o.W.kalite(i); o.kaydet(); ayar(geri), i == int(o.K.kalite)))
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", 12)
	var ha := ["Yavaş", "Orta", "Hızlı"]
	for i in 3:
		h.add_child(dugme(ha[i], func() -> void: o.K.hassas = i; o.kaydet(); ayar(geri), i == int(o.K.hassas)))
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 10)
	v.add_child(etiket("Grafik", 24, KEH))
	v.add_child(a)
	v.add_child(etiket("Bakış hızı", 24, KEH))
	v.add_child(h)
	panel("Ayarlar", "", [["Tamam", geri], ["Ses: " + ("açık" if o.K.ses else "kapalı"), func() -> void: o.K.ses = not o.K.ses; o.ses_uygula(); o.kaydet(); ayar(geri)]], v)
func duraklat() -> void:
	panel("Duraklatıldı", "", [["Sürdür", kapat], ["Harita", harita], ["Ayarlar", ayar.bind(duraklat)], ["Ana menü", ana]])
func kapat() -> void:
	temizle()
	o.mod = "oyun"
func harita() -> void:
	var t := Control.new()
	t.custom_minimum_size = Vector2(980, 470)
	t.draw.connect(func() -> void:
		var r := Rect2(255, 0, 470, 470)
		t.draw_texture_rect(har, r, false)
		var f := func(x: float, z: float) -> Vector2: return r.position + Vector2(x + 240, z + 240) / 480 * 470
		for i in o.aniyer.size():
			if not (float(i) in o.K.ani) and not (i in o.K.ani):
				t.draw_circle(f.call(o.aniyer[i].x, o.aniyer[i].z), 5, SU)
		if hed != null:
			t.draw_circle(f.call(hed.x, hed.z), 9, KEH)
		t.draw_circle(f.call(o.P.x, o.P.z), 8, Color.WHITE)
		t.draw_string(yazi, Vector2(0, 40), "Beyaz: sen", 0, 240, 22, MUR)
		t.draw_string(yazi, Vector2(0, 74), "Turuncu: görev", 0, 240, 22, KEH)
		t.draw_string(yazi, Vector2(0, 108), "Mavi: anılar %d/12" % o.K.ani.size(), 0, 245, 22, SU))
	panel("Harita", "", [["Kapat", kapat]], t)
func dukkan() -> void:
	var g := GridContainer.new()
	g.columns = 2
	g.add_theme_constant_override("h_separation", 26)
	g.add_theme_constant_override("v_separation", 12)
	for q in Veri.PARCA:
		var l: int = o.sv(q[0])
		var c := 120 * (l + 1)
		var h := HBoxContainer.new()
		h.custom_minimum_size.x = 477
		var v := VBoxContainer.new()
		v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		v.add_child(etiket("%s  %d/3" % [q[1], l], 25))
		v.add_child(etiket(q[2], 20, Color(MUR, 0.75)))
		h.add_child(v)
		h.add_child(dugme("Tam" if l > 2 else "%d" % c, al.bind(q[0], c), true, l < 3 and o.K.kredi >= c))
		g.add_child(h)
	panel("Defne'nin kliniği", "Kredin: %d. Düşmanlardan, anılardan ve görevlerden kazanırsın." % o.K.kredi, [["Kapat", kapat]], g)
func al(k: String, c: int) -> void:
	o.K.kredi -= c
	o.K.par[k] = o.sv(k) + 1
	if k == "can":
		o.hp = o.enhp()
	o.S.cal("topla")
	o.kaydet()
	dukkan()
