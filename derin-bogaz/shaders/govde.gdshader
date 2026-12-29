shader_type spatial;
render_mode cull_disabled;
// Karakter ve makineler: malzeme türü köşe renginin alfasında (kumaş, deri, metal, ten, ışık)
#include "isik.gdshaderinc"
uniform sampler2D deri : hint_normal, filter_linear_mipmap; uniform sampler2D metal_n : hint_normal, filter_linear_mipmap; uniform sampler2D metal_d : source_color, filter_linear_mipmap;
uniform vec3 boya : source_color = vec3(1.0); uniform vec3 isik_renk = vec3(1.0); uniform float guc = 3.2; uniform float vurus = 0.0; uniform bool halk = false;
varying vec3 wp; varying vec3 wn; varying vec3 rp; varying float mt; varying vec3 tint;
void vertex() {
	rp = vec3(UV, UV2.x); mt = COLOR.a; tint = halk ? INSTANCE_CUSTOM.rgb : boya;
	if (halk) { float k = clamp(1.4 - VERTEX.y, 0.0, 1.4); float f = TIME * 5.5 + INSTANCE_CUSTOM.a * 40.0; VERTEX.z += sin(f + atan(VERTEX.x, VERTEX.z) * 2.0) * 0.045 * k; VERTEX.x += sin(f * 0.5) * 0.03 * k; VERTEX.y += abs(sin(f * 0.5)) * 0.035; }
	wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; wn = normalize(mat3(MODEL_MATRIX) * NORMAL);
}
void fragment() {
	vec3 a = COLOR.rgb; float r = 0.8, m = 0.0; vec2 uv = mix(rp.xy, rp.zy, step(0.5, UV2.y)); vec3 em = vec3(0.0); vec3 dn = vec3(0.5, 0.5, 1.0);
	float ten = 0.0;
	if (mt < 0.12) { dn = texture(deri, uv * 5.0).rgb; vec2 w = sin(uv * 900.0) * smoothstep(5.0, 1.0, length(VIEW)); a *= tint * (0.95 + 0.07 * w.x * w.y); r = 0.72; }
	else if (mt < 0.4) { dn = texture(deri, uv * 3.0).rgb; r = 0.36; }
	else if (mt < 0.62) { vec3 t = texture(metal_d, uv * 0.55).rgb; float g = dot(t, vec3(0.33)); dn = mix(vec3(0.5, 0.5, 1.0), texture(metal_n, uv * 0.55).rgb, 0.5); a *= tint * mix(0.75, 1.7, clamp(g * 2.2, 0.0, 1.0)); r = mix(0.62, 0.34, clamp(g * 2.5, 0.0, 1.0)); m = 0.8; vec3 pc = abs(fract(rp * vec3(3.1, 2.6, 3.4) + 0.5) - 0.5); float cz = smoothstep(0.012, 0.03, min(pc.y, pc.z)); float le = smoothstep(0.45, 0.75, gurultu(uv * 9.0) * 0.6 + gurultu(uv * 31.0) * 0.4); a *= mix(0.25, 1.0, cz) * mix(1.0, 0.45, le); r = mix(r, 0.8, le * 0.7); }
	else if (mt < 0.88) { r = 0.42; ten = 1.0; }
	else { em = a * isik_renk * guc; a = vec3(0.0); }
	vec2 nn = (dn.xy * 2.0 - 1.0) * 0.45; vec3 up = vec3(0.0, 1.0, 0.0), tx = normalize(cross(up, NORMAL) + 1e-4), ty = cross(NORMAL, tx); NORMAL = normalize(NORMAL + tx * nn.x + ty * nn.y);
	vec4 L = kent_isigi(wp, wn * 0.6); vec3 n = normalize(mat3(INV_VIEW_MATRIX) * NORMAL);
	float fr = pow(1.0 - min(abs(dot(NORMAL, VIEW)), 1.0), 3.0); vec3 dif = L.rgb * (0.62 + 0.5 * n.y);
	ALBEDO = a; ROUGHNESS = r; METALLIC = m; SPECULAR = 0.5;
	EMISSION = em + (a * (1.0 - m * 0.55) + vec3(0.03)) * dif * (ten > 0.5 ? 0.95 : 1.25) + a * vec3(0.9, 0.25, 0.12) * ten * 0.05 + (vec3(0.05, 0.16, 0.17) + L.rgb * 0.2) * fr * (mt < 0.25 && mt > 0.05 ? 0.3 : 0.8) * step(mt, 0.88) + vec3(0.9, 0.35, 0.2) * vurus * (0.25 + fr);
}
