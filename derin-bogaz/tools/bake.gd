extends SceneTree
# city.bin / models.bin / gltf eşyalarını sıkıştırılmış Godot mesh kaynaklarına çevirir
func _init() -> void:
	DirAccess.make_dir_recursive_absolute("res://assets/bake")
	var J: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://assets/gen/city.json"))
	var f := FileAccess.open("res://assets/gen/city.bin", FileAccess.READ)
	var mats := {}
	var pre := "res://assets/tex/"
	var tx := func(n: String) -> Texture2D: return load(pre + n)
	var walls := [["red_plaster_weathered", 0.25, Vector4(0.27, 0.22, 0.73, 0.84), 1.0, 0.42, 0.88], ["concrete_wall_007", 0.2, Vector4(0.06, 0.24, 0.94, 0.8), 0.0, 0.4, 0.45], ["worn_plaster_wall", 0.22, Vector4(0.25, 0.22, 0.75, 0.8), 0.0, 0.42, 0.8], ["cini", 0.28, Vector4(0.31, 0.18, 0.69, 0.86), 1.0, 0.34, 0.75]]
	for i in 5:
		var w: Array = walls[i] if i < 4 else ["brick_wall_006", 0.3, Vector4(0.07, 0.1, 0.93, 0.8), 0.0, 0.72, 0.82]
		var m := ShaderMaterial.new()
		m.shader = load("res://shaders/bina.gdshader")
		var e: String = ".png" if w[0] == "cini" else ".jpg"
		for q in [["alb", "_d"], ["nor", "_n"], ["ruf", "_r"]]:
			m.set_shader_parameter(q[0], tx.call(w[0] + q[1] + e))
		m.set_shader_parameter("olcek", w[1])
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
		if h.m in ["glow", "sign"]:
			a[Mesh.ARRAY_TANGENT] = null
		if h.m == "glow":
			a[Mesh.ARRAY_NORMAL] = null
			a[Mesh.ARRAY_TEX_UV] = null
			a[Mesh.ARRAY_TEX_UV2] = null
			var c: PackedColorArray = a[Mesh.ARRAY_COLOR]
			for i in c.size():
				c[i].a *= 0.5
				a[Mesh.ARRAY_COLOR] = c
		var key: String = h.c + ("_d" if h.m == "det" else "")
		if not chunks.has(key):
			chunks[key] = ArrayMesh.new()
		var am: ArrayMesh = chunks[key]
		am.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a)
		am.surface_set_material(am.get_surface_count() - 1, mats[h.m])
	for k in chunks:
		ResourceSaver.save(chunks[k], "res://assets/bake/c_%s.res" % k, ResourceSaver.FLAG_COMPRESS)
	# modeller
	var G: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://assets/gen/models.json"))
	f = FileAccess.open("res://assets/gen/models.bin", FileAccess.READ)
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
	# eşyalar
	var info := {}
	for n in DirAccess.get_directories_at("res://assets/props"):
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
			out.surface_set_material(out.get_surface_count() - 1, m)
		ResourceSaver.save(out, "res://assets/bake/p_%s.res" % n, ResourceSaver.FLAG_COMPRESS)
		info[n] = [tot, sum, out.get_aabb().size]
		root.free()
	print(info)
	var o := FileAccess.open("res://assets/bake/kent.json", FileAccess.WRITE)
	o.store_string(JSON.stringify({solids = J.solids, props = J.props, shards = J.shards, reds = J.reds, bones = G.bones}))
	o.close()
	quit()
