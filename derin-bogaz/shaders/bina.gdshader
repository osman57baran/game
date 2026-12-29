shader_type spatial;
// Cephe: PBR duvar + derinlikli pencere. Camın arkasında gerçek perspektifli oda (interior mapping).
#include "isik.gdshaderinc"
uniform sampler2D alb : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D nor : hint_normal, filter_linear_mipmap;
uniform sampler2D ruf : filter_linear_mipmap;
uniform float olcek = 0.25;
uniform vec4 pencere = vec4(0.24, 0.2, 0.76, 0.82); // sol, alt, sağ, üst
uniform float kemer = 0.0;
uniform float yanik = 0.42;
uniform float sicak = 0.8;
uniform float dukkan = 0.0; uniform float metalik = 0.0; uniform float kabart = 0.0; // >0: r dokusunda g=yükseklik b=AO
global uniform float g_detay;
varying vec3 wp; varying vec3 wn; varying vec3 vt; varying float tohum;
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; wn = NORMAL; tohum = COLOR.a;
	vec3 v = CAMERA_POSITION_WORLD - wp; vt = vec3(dot(v, TANGENT.xyz), v.y, dot(v, NORMAL)); }
void fragment() {
	vec2 cell = floor(UV), f = fract(UV); f.y = f.y; float d = length(vt);
	vec2 du = UV2 * vec2(1.0, -1.0) * olcek; float pao = 1.0;
	if (kabart > 0.0) { // displacement: yükseklik haritasında ışın yürüt, kabartı kendini örtsün
		if (d < 26.0 && g_detay > 0.5) {
			vec3 tv = normalize(vt); vec2 ad = tv.xy / max(tv.z, 0.28) * vec2(1.0, -1.0) * kabart * olcek * smoothstep(26.0, 14.0, d); float ks = 1.0 / 9.0, y = 1.0, py = 1.0, ph = 1.0; vec2 dx = dFdx(du), dy = dFdy(du);
			for (int i = 0; i < 9; i++) { float hh = textureGrad(ruf, du, dx, dy).g; if (hh >= y) { float o = (hh - y) / max((hh - y) + (py - ph), 1e-4); du += ad * ks * o; break; } ph = hh; py = y; y -= ks; du -= ad * ks; }
		}
	}
	vec3 a = texture(alb, du).rgb * COLOR.rgb; vec3 pt = texture(ruf, du).rgb;
	float r = pt.r; if (kabart > 0.0) pao = pt.b;
	float kir = gurultu(vec2(UV2.x * 0.7 + tohum * 40.0, UV2.y * 0.13)) * 0.5 + 0.55; a *= kir;
	NORMAL_MAP = texture(nor, du).rgb; NORMAL_MAP_DEPTH = 1.1;
	vec3 em = vec3(0.0); float met = 0.0; float cita = 0.0;
	vec4 w = pencere; vec2 c = vec2((w.x + w.z) * 0.5, w.w - (w.z - w.x) * 0.9);
	vec2 hs = (vec2(w.z - w.x, w.w - w.y)) * 0.5, q = abs(f - (w.xy + w.zw) * 0.5) - hs;
	float kn = max(q.x, q.y);
	if (kemer > 0.5) { vec2 p = (f - c) / vec2(1.0, 0.9); if (p.y > 0.0) kn = max(kn, (length(vec2(abs(p.x) + 0.16, p.y)) - (hs.x + 0.16)) * 0.9); }
	float ic = step(kn, 0.0), cer = step(kn, 0.035) - ic;
	float id = hash21(cell + floor(tohum * 97.0)), id2 = hash21(cell * 1.7 + 31.0 + tohum * 13.0);
	if (cer > 0.5) { a = mix(a * 0.75, vec3(0.34, 0.32, 0.29) * COLOR.rgb, 0.7); NORMAL_MAP_DEPTH = 0.2; }
	if (ic > 0.5) {
		vec3 dir = -normalize(vt) ; dir.xy /= vec2(3.6, 4.0); dir.z = max(-dir.z, 0.02) / 4.2; // hücre birimi, z içeri
		vec3 dd = vec3(sign(dir.x), sign(dir.y), 1.0); vec3 p0 = vec3(f, 0.0);
		vec3 tt = (vec3(step(0.0, dir.x), step(0.0, dir.y), 1.0) - p0) / (dir + vec3(1e-5) * dd);
		float t = min(tt.x, min(tt.y, tt.z)); vec3 h = p0 + dir * t;
		float acik = step(1.0 - yanik, id); vec3 ton = id2 < sicak ? mix(vec3(1.0, 0.50, 0.20), vec3(1.0, 0.72, 0.45), id) : fract(id2 * 31.0) < 0.5 ? vec3(0.20, 0.68, 1.0) : fract(id2 * 31.0) < 0.8 ? vec3(0.62, 0.30, 1.0) : vec3(1.0, 0.18, 0.40);
		vec3 oda = mix(vec3(0.75, 0.6, 0.45), vec3(0.4, 0.55, 0.5), step(0.6, fract(id2 * 7.0)));
		if (t == tt.y) oda *= dir.y > 0.0 ? 1.25 : 0.4; else if (t == tt.x) { oda *= 0.7; oda *= 1.0 - 0.6 * step(0.35, h.z) * step(h.z, 0.75) * step(h.y, 0.62) * step(0.15, fract(h.y * 5.0)); }
		else { float s = step(0.5, id2) ; oda *= 1.0 - 0.65 * s * step(abs(h.x - 0.35), 0.2) * step(h.y, 0.7) ; oda += 0.5 * (1.0 - s) * step(abs(h.x - 0.6), 0.13) * step(abs(h.y - 0.58), 0.1); }
		if (dukkan > 0.5) {
			float yan = t == tt.x ? h.z : h.x; ton = id2 < 0.3 ? vec3(1.0, 0.55, 0.22) : id2 < 0.55 ? vec3(1.0, 0.12, 0.36) : id2 < 0.8 ? vec3(0.10, 0.62, 1.0) : vec3(0.60, 0.25, 1.0);
			if (id < 0.62) { // raflı dükkân: arkadan aydınlatılmış vitrin
				vec2 iz = vec2(yan * 9.0, h.y * 4.0), ur = floor(iz); float mal = step(0.14, fract(iz.x)) * step(fract(iz.x), 0.9) * step(fract(iz.y), 0.35 + 0.5 * hash21(ur + 2.0)) * step(0.06, fract(iz.y)); float bant = smoothstep(0.93, 0.98, fract(iz.y));
				if (t != tt.y) { float hu = hash21(ur + 5.0 + id * 40.0) * 6.283; vec3 mr = 0.5 + 0.5 * cos(hu + vec3(0.0, 2.1, 4.2)); float ys = fract(iz.x) - 0.5; oda = mix(vec3(0.05) + 0.16 * smoothstep(0.2, 1.0, fract(iz.y)), (0.06 + 0.75 * mr * mr * hash21(ur + 2.7)) * (1.15 - 2.2 * ys * ys) * (0.45 + 0.8 * fract(iz.y)) + 0.35 * step(abs(ys + 0.12), 0.03), mal) + bant * 2.2; }
			} else { // boş neon oda: tavanda çizgiler, içeride karaltılar
				oda = vec3(0.16); if (t == tt.y && dir.y > 0.0) oda += 2.5 * smoothstep(0.40, 0.46, abs(fract(h.z * 3.0) - 0.5)); if (t == tt.z) { vec2 k = vec2(abs(fract(h.x * 2.0 + id) - 0.5), h.y); float ins = min(length((k - vec2(0.0, 0.42)) / vec2(0.10, 0.065)), length((k - vec2(0.0, 0.12)) / vec2(0.19, 0.24))); oda = mix(vec3(0.03), vec3(0.55), smoothstep(0.9, 1.0, ins)); oda += smoothstep(0.03, 0.01, abs(h.y - 0.72)) * 2.0; }
			}
			acik = 1.0; }
		float isi = (1.0 - 0.45 * h.z) * (0.55 + 0.6 * smoothstep(1.0, 0.2, distance(h, vec3(0.5, 0.95, 0.5))));
		em = oda * ton * isi * acik * mix(0.55, 1.5, id2) * (dukkan > 0.5 ? 0.9 : 1.0);
		float perde = step(f.y, w.w) * step(1.0 - fract(id * 13.0) * 0.55, (f.y - w.y) / (w.w - w.y)) * step(dukkan, 0.5); em = mix(em, ton * 0.24 * acik * (0.8 + 0.2 * sin(f.x * 90.0)), perde);
		cita = dukkan > 0.5 ? step(abs(abs(f.x - 0.5) - 0.17), 0.008) : step(abs(f.x - (w.x + w.z) * 0.5), 0.011) + step(abs(f.y - mix(w.y, w.w, 0.62)), 0.009);
		if (dukkan > 0.5 && id > 0.80) { float ol = fract(f.y * 26.0); em = vec3(0.0); perde = 0.0; float yz = gurultu(vec2(f.x * 5.0 + id * 90.0, f.y * 7.0)); vec3 gr = mix(vec3(1.0, 0.1, 0.35), vec3(0.1, 0.6, 1.0), step(0.5, id2)); a = mix(vec3(0.10, 0.11, 0.13) * (0.5 + 0.7 * ol), gr * 0.35 * (0.5 + 0.6 * ol), smoothstep(0.035, 0.0, abs(yz - 0.52)) * step(0.4, id2)); r = 0.45; met = 0.6; cita = 0.0; NORMAL_MAP = vec3(0.5, 0.35 + 0.3 * ol, 1.0); } else {
		float golge = smoothstep(0.0, 0.05, -kn); a = vec3(0.012, 0.02, 0.022); r = 0.07; met = 0.0; NORMAL_MAP = vec3(0.5, 0.5, 1.0);
		em *= golge; if (cita > 0.5) { a = vec3(0.06, 0.065, 0.06); em = vec3(0.0); r = 0.5; }
		em += vec3(0.02, 0.055, 0.06) * (1.0 - golge * 0.4);
		em = mix(em, ton * acik * 0.34 * oda, smoothstep(70.0, 160.0, d)); }
	}
	vec4 L = kent_isigi(wp, wn); vec3 yon = L.rgb;
	a *= mix(0.55, 1.0, L.a) * mix(1.0, pao, 1.0 - ic); if (cer < 0.5 && ic < 0.5) met = max(met, metalik);
	ALBEDO = a; ROUGHNESS = clamp(r * 0.85, 0.05, 1.0); METALLIC = met; SPECULAR = 0.5;
	EMISSION = em + a * yon * (0.75 + 0.25 * clamp((NORMAL_MAP.y - 0.5) * -2.0 + 0.5, 0.0, 2.0)) * 1.35; AO = L.a * mix(1.0, pao, 1.0 - ic);
}
