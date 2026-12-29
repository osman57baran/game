shader_type spatial;
render_mode cull_disabled;
// Yürüyen halk: bacak ve kollar köşede döner (renk: bacak, baldır, kol, önkol ağırlığı)
#include "isik.gdshaderinc"
#include "ortak_isik.gdshaderinc"
uniform sampler2D alb : source_color, filter_linear_mipmap;
uniform float ten = 0.0; uniform float sac = 0.0; uniform vec3 kalca; uniform vec3 omuz;
varying vec3 wp; varying vec3 wn;
void don(inout vec3 v, inout vec3 n, float y, float a) { float s = sin(a), c = cos(a); v.y -= y; v = vec3(v.x, v.y * c - v.z * s, v.y * s + v.z * c); v.y += y; n = vec3(n.x, n.y * c - n.z * s, n.y * s + n.z * c); }
void vertex() {
	float hz = INSTANCE_CUSTOM.g, f = TIME * (4.6 + 3.5 * step(1.5, hz)) + INSTANCE_CUSTOM.r * 40.0, g = VERTEX.x > 0.0 ? 1.0 : -1.0, k = min(hz, 1.0) * (1.0 + 0.5 * step(1.5, hz)), s = sin(f) * g, c = cos(f) * g;
	don(VERTEX, NORMAL, kalca.z, (max(0.0, c) * 0.85 + 0.08) * k * COLOR.g);
	don(VERTEX, NORMAL, kalca.y, -s * 0.45 * k * COLOR.r);
	don(VERTEX, NORMAL, omuz.z, (-0.25 - 0.9 * step(1.5, hz)) * COLOR.a);
	don(VERTEX, NORMAL, omuz.y, s * 0.42 * k * COLOR.b);
	VERTEX.y += abs(cos(f)) * 0.03 * k;
	wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; wn = normalize(mat3(MODEL_MATRIX) * NORMAL);
}
void fragment() {
	vec4 t = texture(alb, UV); if (sac > 0.5 && t.a < 0.4) discard;
	vec3 n = normalize(mat3(INV_VIEW_MATRIX) * NORMAL); float fr = pow(1.0 - abs(dot(NORMAL, VIEW)), 3.0);
	ALBEDO = t.rgb; ROUGHNESS = 0.7; vec4 L = kent_isigi(wp, wn * 0.6); EMISSION = kisi_isik(t.rgb, wp, wn, n, 0.3) + (vec3(0.03, 0.1, 0.13) + L.rgb * 0.4) * fr * 0.7;
}
