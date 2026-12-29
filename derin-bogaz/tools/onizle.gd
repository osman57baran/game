extends Node3D
# Karakter vitrini (yalnız geliştirmede): godot tools/onizle.tscn -- ad ad ...
func _ready() -> void:
	RenderingServer.global_shader_parameter_set("g_isik", load("res://assets/gen/light.png"))
	var we := WorldEnvironment.new()
	var e := Environment.new()
	e.background_mode = Environment.BG_COLOR
	e.background_color = Color(0.05, 0.06, 0.08)
	e.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	e.ambient_light_color = Color(0.5, 0.6, 0.8)
	e.ambient_light_energy = 0.35
	e.tonemap_mode = Environment.TONE_MAPPER_ACES
	e.glow_enabled = true
	we.environment = e
	add_child(we)
	for q in [[Vector3(3, 4, 5), Color(1, 0.9, 0.8), 1.3], [Vector3(-5, 3, -4), Color(0.2, 0.7, 1), 2.0], [Vector3(6, 2, -4), Color(1, 0.2, 0.4), 1.6]]:
		var l := DirectionalLight3D.new()
		l.light_color = q[1]
		l.light_energy = q[2]
		add_child(l)
		l.look_at_from_position(q[0], Vector3.ZERO)
	var K: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://assets/bake/insan.json"))
	var ad := OS.get_cmdline_user_args()
	var yuz := "--yuz" in ad
	var arka := "--arka" in ad
	ad = Array(ad).filter(func(x: String) -> bool: return not x.begins_with("--"))
	var ar := 0.42 if yuz else 0.95
	for i in ad.size():
		var n := Insan.new()
		add_child(n)
		n.kur(ad[i], K[ad[i]])
		n.position = Vector3(500 + (i - (ad.size() - 1) / 2.0) * ar, 0, 500)
		n.rotation.y = 0.35 + (PI if arka else 0.0)
		if "--nisan" in ad or "--nisan" in OS.get_cmdline_user_args():
			n.silah_tak("tufek")
			n.nisan = 1.0
		for j in 40:
			n.guncelle(0.05)
	var c := Camera3D.new()
	add_child(c)
	c.position = Vector3(500, 1.62 if yuz else 1.0, 500 + (2.1 if yuz else 6.4))
	c.fov = 28 if yuz else 36
	c.current = true
	for i in 6:
		await get_tree().process_frame
	get_viewport().get_texture().get_image().save_png("/tmp/claude-0/s/452630705041/scratchpad/v_%s.png" % ("yuz" if yuz else "arka" if arka else "boy"))
	get_tree().quit()
