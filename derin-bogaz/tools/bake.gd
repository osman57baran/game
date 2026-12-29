extends SceneTree
# city.bin / models.bin / gltf eşyalarını sıkıştırılmış Godot mesh kaynaklarına çevirir
func _init() -> void:
	DirAccess.make_dir_recursive_absolute("res://assets/bake")
	if "insan" in OS.get_cmdline_user_args():
		insanlar()
		modeller()
		quit()
		return
	var J: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://assets/gen/city.json"))
	var f := FileAccess.open("res://assets/gen/city.bin", FileAccess.READ)
	var mats := {}
	var pre := "res://assets/tex/"
	var tx := func(n: String) -> Texture2D: return load(pre + n)
	var walls := [["panel", 0.18, Vector4(0.05, 0.30, 0.95, 0.80), 0.0, 0.40, 0.42], ["concrete_wall_007", 0.2, Vector4(0.10, 0.24, 0.90, 0.82), 0.0, 0.42, 0.5], ["worn_plaster_wall", 0.22, Vector4(0.25, 0.22, 0.75, 0.8), 0.0, 0.42, 0.8], ["cini", 0.28, Vector4(0.31, 0.18, 0.69, 0.86), 1.0, 0.34, 0.75]]
	for i in 5:
		var w: Array = walls[i] if i < 4 else ["brick_wall_006", 0.3, Vector4(0.07, 0.1, 0.93, 0.8), 0.0, 0.72, 0.82]
		var m := ShaderMaterial.new()
		m.shader = load("res://shaders/bina.gdshader")
		var e: String = ".png" if w[0] in ["cini", "panel"] else ".jpg"
		for q in [["alb", "_d"], ["nor", "_n"], ["ruf", "_r"]]:
			m.set_shader_parameter(q[0], tx.call(w[0] + q[1] + e))
		m.set_shader_parameter("olcek", w[1])
		m.set_shader_parameter("metalik", 0.45 if w[0] == "panel" else 0.0)
		m.set_shader_parameter("kabart", 0.30 if w[0] == "panel" else 0.0)
		m.set_shader_parameter("pencere", w[2])
		m.set_shader_parameter("kemer", w[3])
		m.set_shader_parameter("yanik", w[4])
		m.set_shader_parameter("sicak", w[5])
		m.set_shader_parameter("dukkan", 1.0 if i == 4 else 0.0)
		mats["wall%d" % i if i < 4 else "shop"] = m
	for q in [["trim", "concrete_wall_007", 0.35, 0.65, 0.0, 0.0], ["det", "concrete_wall_007", 0.35, 0.6, 0.0, 0.0], ["roof", "bitumen", 0.25, 0.35, 0.0, 0.0], ["dome", "rusty_painted_metal", 0.2, 0.32, 0.6, 0.0], ["cloth", "fabric_leather_01", 0.8, 0.8, 0.0, 1.0]]:
		var m := ShaderMaterial.new()
		m.shader = load("res://shaders/duz.gdshader")
		m.set_shader_parameter("alb", tx.call(q[1] + "_d.jpg"))
		m.set_shader_parameter("nor", tx.call(q[1] + "_n.jpg"))
		m.set_shader_parameter("olcek", q[2])
		m.set_shader_parameter("ruf", q[3])
		m.set_shader_parameter("metal", q[4])
		m.set_shader_parameter("kumas", q[5])
		mats[q[0]] = m
	for k in ["glow", "sign"]:
		var m := ShaderMaterial.new()
		m.shader = load("res://shaders/isikli.gdshader")
		m.set_shader_parameter("tabela", 1.0 if k == "sign" else 0.0)
		m.set_shader_parameter("atlas", load("res://assets/gen/signs.png"))
		mats[k] = m
	var hm := ShaderMaterial.new()
	hm.shader = load("res://shaders/holo.gdshader")
	mats["holo"] = hm
	for k in mats:
		ResourceSaver.save(mats[k], "res://assets/bake/m_%s.res" % k)
		mats[k] = load("res://assets/bake/m_%s.res" % k)
	var chunks := {}
	for h in J.meshes:
		f.seek(int(h.o))
		var v := int(h.v)
		var a := []
		a.resize(Mesh.ARRAY_MAX)
		a[Mesh.ARRAY_VERTEX] = f.get_buffer(v * 12).to_vector3_array()
		a[Mesh.ARRAY_NORMAL] = f.get_buffer(v * 12).to_vector3_array()
		a[Mesh.ARRAY_TANGENT] = f.get_buffer(v * 16).to_float32_array()
		a[Mesh.ARRAY_TEX_UV] = f.get_buffer(v * 8).to_vector2_array()
		a[Mesh.ARRAY_TEX_UV2] = f.get_buffer(v * 8).to_vector2_array()
		a[Mesh.ARRAY_COLOR] = f.get_buffer(v * 16).to_color_array()
		a[Mesh.ARRAY_INDEX] = f.get_buffer(int(h.i) * 4).to_int32_array()
		if h.m in ["glow", "sign", "holo"]:
			a[Mesh.ARRAY_TANGENT] = null
		if h.m == "glow":
			a[Mesh.ARRAY_NORMAL] = null
			a[Mesh.ARRAY_TEX_UV] = null
			a[Mesh.ARRAY_TEX_UV2] = null
			var c: PackedColorArray = a[Mesh.ARRAY_COLOR]
			for i in c.size():
				c[i].a *= 0.5
				a[Mesh.ARRAY_COLOR] = c
		var key: String = h.c + ("_d" if h.m == "det" else "_h" if h.m == "holo" else "")
		if not chunks.has(key):
			chunks[key] = ArrayMesh.new()
		var am: ArrayMesh = chunks[key]
		am.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a)
		am.surface_set_material(am.get_surface_count() - 1, mats[h.m])
	for k in chunks:
		ResourceSaver.save(chunks[k], "res://assets/bake/c_%s.res" % k, ResourceSaver.FLAG_COMPRESS)
	insanlar()
	modeller()
	esyalar(J)
	quit()
func modeller() -> void:
	var G: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://assets/gen/models.json"))
	var f := FileAccess.open("res://assets/gen/models.bin", FileAccess.READ)
	for n in G.models:
		var h: Dictionary = G.models[n]
		f.seek(int(h.o))
		var v := int(h.v)
		var a := []
		a.resize(Mesh.ARRAY_MAX)
		var P := f.get_buffer(v * 12).to_vector3_array()
		var N := f.get_buffer(v * 12).to_vector3_array()
		a[Mesh.ARRAY_VERTEX] = P
		a[Mesh.ARRAY_NORMAL] = N
		a[Mesh.ARRAY_COLOR] = f.get_buffer(v * 16).to_color_array()
		var u := PackedVector2Array()
		var u2 := PackedVector2Array()
		u.resize(v)
		u2.resize(v)
		for i in v:
			u[i] = Vector2(P[i].x, P[i].y)
			u2[i] = Vector2(P[i].z, 1.0 if absf(N[i].x) > 0.7 else 0.0)
		a[Mesh.ARRAY_TEX_UV] = u
		a[Mesh.ARRAY_TEX_UV2] = u2
		if h.skin:
			a[Mesh.ARRAY_WEIGHTS] = f.get_buffer(v * 16).to_float32_array()
			a[Mesh.ARRAY_BONES] = f.get_buffer(v * 16).to_int32_array()
		a[Mesh.ARRAY_INDEX] = f.get_buffer(int(h.i) * 4).to_int32_array()
		var am := ArrayMesh.new()
		am.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a)
		ResourceSaver.save(am, "res://assets/bake/x_%s.res" % n, ResourceSaver.FLAG_COMPRESS)
func esyalar(J: Dictionary) -> void:
	var info := {}
	for n2 in Array(DirAccess.get_directories_at("res://assets/props")) + ["araba_uzak"]:
		var n: String = n2.trim_suffix("_uzak")
		var root: Node = load("res://assets/props/%s/%s.gltf" % [n, n]).instantiate()
		var out := ArrayMesh.new()
		var todo: Array = [[root, Transform3D.IDENTITY]]
		var tot := 0
		var L := []
		while todo:
			var e: Array = todo.pop_back()
			var t: Transform3D = e[1] * (e[0].transform if e[0] is Node3D else Transform3D.IDENTITY)
			for c in e[0].get_children():
				todo.append([c, t])
			if e[0] is MeshInstance3D and e[0].mesh:
				for s in e[0].mesh.get_surface_count():
					L.append([e[0].mesh, s, t])
					tot += e[0].mesh.surface_get_array_index_len(s) / 3
		var target := 1500.0 if n != "CoffeeCart_01" else 9000.0
		if n in ["araba", "otomat", "siper_a", "siper_b"]: # Blender modelleri
			target = 900.0 if n2 != n else 4200.0 if n == "araba" else 1700.0
		if n in ["street_lamp_01"]:
			target = 450.0
		if n in ["exterior_aircon_unit"]:
			target = 420.0
		var sum := 0
		for q in L:
			var a: Array = q[0].surface_get_arrays(q[1])
			var im := ImporterMesh.new()
			im.add_surface(Mesh.PRIMITIVE_TRIANGLES, a)
			im.generate_lods(80, 25, [])
			var want: float = target * 3.0 * a[Mesh.ARRAY_INDEX].size() / 3.0 / tot
			var idx: PackedInt32Array = a[Mesh.ARRAY_INDEX]
			for l in im.get_surface_lod_count(0):
				if idx.size() > want:
					idx = im.get_surface_lod_indices(0, l)
			var st := SurfaceTool.new()
			st.begin(Mesh.PRIMITIVE_TRIANGLES)
			var mp := {}
			var k := 0
			for i in idx:
				if not mp.has(i):
					mp[i] = k
					k += 1
					st.set_normal((q[2].basis * a[Mesh.ARRAY_NORMAL][i]).normalized())
					st.set_uv(a[Mesh.ARRAY_TEX_UV][i])
					st.add_vertex(q[2] * a[Mesh.ARRAY_VERTEX][i])
				st.add_index(mp[i])
			st.generate_tangents()
			st.commit(out)
			sum += idx.size() / 3
			var sm: BaseMaterial3D = q[0].surface_get_material(q[1])
			var m := ShaderMaterial.new()
			m.shader = load("res://shaders/esya.gdshader")
			m.set_shader_parameter("alb", sm.albedo_texture)
			m.set_shader_parameter("nor", sm.normal_texture)
			m.set_shader_parameter("arm", sm.roughness_texture)
			if sm.emission_enabled:
				m.set_shader_parameter("isi", sm.emission_texture)
			out.surface_set_material(out.get_surface_count() - 1, m)
		ResourceSaver.save(out, "res://assets/bake/p_%s.res" % n2, ResourceSaver.FLAG_COMPRESS)
		info[n2] = [tot, sum, out.get_aabb().size]
		root.free()
	print(info)
	var o := FileAccess.open("res://assets/bake/kent.json", FileAccess.WRITE)
	o.store_string(JSON.stringify({solids = J.solids, props = J.props, shards = J.shards, reds = J.reds, siper = J.siper}))
	o.close()

func insanlar() -> void:
	var f := FileAccess.open("res://assets/gen/insan.bin", FileAccess.READ)
	var G: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://assets/gen/insan.json"))
	var kem := {}
	var duz: Texture2D = load("res://assets/insan/duz_n.png")
	for n in G:
		var im := ImporterMesh.new()
		var sivil: bool = n.begins_with("sivil")
		for h in G[n].y:
			f.seek(int(h.o))
			var v := int(h.v)
			var a := []
			a.resize(Mesh.ARRAY_MAX)
			a[Mesh.ARRAY_VERTEX] = f.get_buffer(v * 12).to_vector3_array()
			a[Mesh.ARRAY_NORMAL] = f.get_buffer(v * 12).to_vector3_array()
			a[Mesh.ARRAY_TEX_UV] = f.get_buffer(v * 8).to_vector2_array()
			a[Mesh.ARRAY_WEIGHTS] = f.get_buffer(v * 16).to_float32_array()
			var P: PackedVector3Array = a[Mesh.ARRAY_VERTEX]
			var N: PackedVector3Array = a[Mesh.ARRAY_NORMAL]
			if h.c:
				a[Mesh.ARRAY_COLOR] = f.get_buffer(v * 16).to_color_array()
				var u2 := PackedVector2Array()
				u2.resize(v)
				for i in v:
					u2[i] = Vector2(P[i].z, 1.0 if absf(N[i].x) > 0.7 else 0.0)
				a[Mesh.ARRAY_TEX_UV2] = u2
			a[Mesh.ARRAY_BONES] = f.get_buffer(v * 16).to_int32_array()
			a[Mesh.ARRAY_INDEX] = f.get_buffer(int(h.i) * 4).to_int32_array()
			var m: Dictionary = h.m
			var mat := ShaderMaterial.new()
			if m.tur == "govde":
				mat.shader = load("res://shaders/govde.gdshader")
				mat.set_shader_parameter("deri", load("res://assets/tex/fabric_leather_01_n.jpg"))
				mat.set_shader_parameter("metal_n", load("res://assets/tex/rusty_painted_metal_n.jpg"))
				mat.set_shader_parameter("metal_d", load("res://assets/tex/rusty_painted_metal_d.jpg"))
			else:
				var tuy: bool = m.tur in ["sac", "tuy"]
				mat.shader = load("res://shaders/tuy.gdshader" if tuy else "res://shaders/insan.gdshader")
				mat.set_shader_parameter("alb", load("res://assets/insan/" + m.alb + (".png" if tuy else ".jpg")))
				mat.set_shader_parameter("tur", {"kumas": 0, "ten": 1, "goz": 2, "sac": 3, "tuy": 3, "dis": 0}[m.tur])
				mat.set_shader_parameter("ruf", m.get("ruf", 0.6))
				if m.tur in ["kumas", "dis"]:
					mat.set_shader_parameter("nor", load("res://assets/insan/" + m.nor + ".jpg") if m.has("nor") else duz)
				if m.tur == "tuy":
					mat.set_shader_parameter("kesik", 0.3)
				if m.tur in ["kumas", "dis"]:
					var st := SurfaceTool.new()
					st.create_from_arrays(a)
					st.generate_tangents()
					a[Mesh.ARRAY_TANGENT] = st.commit_to_arrays()[Mesh.ARRAY_TANGENT]
			im.add_surface(Mesh.PRIMITIVE_TRIANGLES, a, [], {}, mat, m.tur)
		im.generate_lods(60, 25, [])
		if sivil:
			sivil_yaz(n, im, G[n].kemik)
			continue
		ResourceSaver.save(im.get_mesh(), "res://assets/bake/i_%s.res" % n, ResourceSaver.FLAG_COMPRESS)
		kem[n] = {kemik = G[n].kemik, avuc = G[n].avuc}
	var o := FileAccess.open("res://assets/bake/insan.json", FileAccess.WRITE)
	o.store_string(JSON.stringify(kem))
	o.close()
# Kalabalık: iskelet yerine köşe gölgelendiricisinde yürür; uzuv bilgisi renge yazılır
func sivil_yaz(n: String, im: ImporterMesh, K: Array) -> void:
	var out := ArrayMesh.new()
	for s in im.get_surface_count():
		var a := im.get_surface_arrays(s)
		var mt: ShaderMaterial = im.get_surface_material(s)
		var ad := im.get_surface_name(s)
		if ad in ["tuy", "dis", "goz"]:
			continue
		var hed := {"ten": 700, "kumas": 900, "sac": 800, "govde": 300}
		var idx: PackedInt32Array = a[Mesh.ARRAY_INDEX]
		for l in im.get_surface_lod_count(s):
			if idx.size() / 3 > hed[ad] * 1.3:
				idx = im.get_surface_lod_indices(s, l)
		var bw: PackedFloat32Array = a[Mesh.ARRAY_WEIGHTS]
		var bb: PackedInt32Array = a[Mesh.ARRAY_BONES]
		var c := PackedColorArray()
		c.resize(bb.size() / 4)
		for i in c.size():
			var q := Color(0, 0, 0, 0)
			for j in 4:
				var b := bb[i * 4 + j]
				var w := bw[i * 4 + j]
				if b in [10, 11, 12, 13, 14, 15]:
					q.r += w
				if b in [11, 12, 14, 15]:
					q.g += w
				if b in [4, 5, 6, 7, 8, 9]:
					q.b += w
				if b in [5, 6, 8, 9]:
					q.a += w
			c[i] = q
		var st := SurfaceTool.new()
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
		var mp := {}
		for i in idx:
			if not mp.has(i):
				mp[i] = mp.size()
				st.set_normal(a[Mesh.ARRAY_NORMAL][i])
				st.set_uv(a[Mesh.ARRAY_TEX_UV][i])
				st.set_color(c[i])
				st.add_vertex(a[Mesh.ARRAY_VERTEX][i])
			st.add_index(mp[i])
		st.commit(out)
		var m := ShaderMaterial.new()
		m.shader = load("res://shaders/sivil.gdshader")
		m.set_shader_parameter("alb", mt.get_shader_parameter("alb"))
		m.set_shader_parameter("ten", 1.0 if ad == "ten" else 0.0)
		m.set_shader_parameter("sac", 1.0 if ad == "sac" else 0.0)
		m.set_shader_parameter("kalca", Vector3(absf(K[10][2]), K[10][3], K[11][3]))
		m.set_shader_parameter("omuz", Vector3(absf(K[4][2]), K[4][3], K[5][3]))
		out.surface_set_material(out.get_surface_count() - 1, m)
		print(n, " ", ad, " ", idx.size() / 3)
	ResourceSaver.save(out, "res://assets/bake/s_%s.res" % n, ResourceSaver.FLAG_COMPRESS)
