shader_type spatial;
render_mode cull_disabled;
// Saç, kaş ve kirpik: alfa kesmeli
#include "isik.gdshaderinc"
#include "ortak_isik.gdshaderinc"
uniform sampler2D alb : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D nor : hint_normal, filter_linear_mipmap;
uniform float kesik = 0.45; uniform float ruf = 0.8; uniform int tur = 0; // 0 kumaş 1 ten 2 göz 3 saç
uniform float vurus = 0.0; uniform float holo = 0.0; uniform float erime = 0.0;
varying vec3 wp; varying vec3 wn;
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; wn = normalize(mat3(MODEL_MATRIX) * NORMAL); }
void fragment() {
	vec4 t = texture(alb, UV); vec3 a = t.rgb; float r = ruf; float sar = 0.15; vec3 em = vec3(0.0);
	if (tur == 0) { NORMAL_MAP = texture(nor, UV).rgb; r = clamp(ruf + (0.35 - dot(a, vec3(0.33))) * 0.25, 0.2, 1.0); }
	if (tur == 1) { sar = 0.45; a = pow(a, vec3(1.12)) * vec3(1.0, 0.93, 0.90); r = 0.46 - 0.12 * dot(a, vec3(0.33)); }
	if (tur == 2) { r = 0.06; }
	if (tur == 3) { r = 0.38; a *= 0.95; }
	if (!FRONT_FACING && tur == 3) NORMAL = -NORMAL;
	vec3 n = normalize(mat3(INV_VIEW_MATRIX) * NORMAL);
	float fr = pow(1.0 - clamp(abs(dot(NORMAL, VIEW)), 0.0, 1.0), 3.5);
	vec4 L = kent_isigi(wp, wn * 0.6);
	ALBEDO = a; ROUGHNESS = r; SPECULAR = tur == 1 ? 0.38 : 0.5;
	em = kisi_isik(a, wp, wn, n, sar) * mix(0.75, 1.0, L.a);
	if (tur == 1) em += a * vec3(0.55, 0.10, 0.05) * fr * 0.35 * (0.3 + dot(L.rgb, vec3(0.33)));
	em += (vec3(0.03, 0.10, 0.13) + L.rgb * 0.45) * fr * (tur == 1 ? 0.45 : 0.75) + vec3(1.0, 0.25, 0.15) * vurus * (0.2 + fr);
	if (holo > 0.5) { float s = 0.65 + 0.35 * sin(wp.y * 220.0 - TIME * 9.0); em = (vec3(0.05, 0.75, 1.0) * (dot(a, vec3(0.5)) + 0.12 + fr * 1.4)) * s * (0.85 + 0.15 * step(0.1, fract(sin(floor(TIME * 14.0)) * 91.7))); ALBEDO = vec3(0.0); SPECULAR = 0.0; if (fract(wp.y * 45.0 - TIME * 0.7) < 0.28) discard; }
	EMISSION = em; ALPHA = t.a; ALPHA_SCISSOR_THRESHOLD = kesik;
}
