class_name Ses extends Node
var havuz: Array[AudioStreamPlayer] = []
var i := 0
var S := {}
var sakin: AudioStreamPlayer
var savas: AudioStreamPlayer
var motor: AudioStreamPlayer
var isi := 0.0
var hedef := 0.0
func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	for n in ["ates", "isabet", "patlama", "yara", "dusman_ates", "atil", "zipla", "adim", "yanki", "topla", "gorev", "arayuz", "konus", "isindi", "bin", "darbe", "hack", "ates_tabanca", "ates_tufek", "ates_pompali", "ates_rayli", "ates_dusman", "doldur", "etli", "kafa", "olum", "vizz", "sekme", "yumruk", "kalkan", "hedef"]:
		S[n] = load("res://assets/audio/%s.ogg" % n)
	for q in 22:
		var p := AudioStreamPlayer.new()
		add_child(p)
		havuz.append(p)
	sakin = _dongu("muzik_sakin", -9)
	savas = _dongu("muzik_savas", -60)
	motor = _dongu("motor", -60)
	_dongu("yagmur", -24)
func _dongu(n: String, db: float) -> AudioStreamPlayer:
	var p := AudioStreamPlayer.new()
	var s: AudioStreamOggVorbis = load("res://assets/audio/%s.ogg" % n)
	s.loop = true
	p.stream = s
	p.volume_db = db
	add_child(p)
	p.play()
	return p
func cal(n: String, db := 0.0, perde := 1.0) -> void:
	if db < -30.0:
		return
	var p := havuz[i]
	i = (i + 1) % havuz.size()
	p.stream = S[n]
	p.volume_db = db - 5.0
	p.pitch_scale = perde * randf_range(0.95, 1.05)
	p.play()
func _process(dt: float) -> void:
	isi = move_toward(isi, hedef, dt * 0.6)
	savas.volume_db = linear_to_db(maxf(0.001, isi * 0.42))
func surus(a: bool, v: float) -> void:
	motor.volume_db = lerpf(motor.volume_db, linear_to_db(0.05 + v * 0.004) if a else -60.0, 0.15)
	motor.pitch_scale = 0.8 + v * 0.045
