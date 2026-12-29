shader_type spatial;
render_mode specular_disabled, shadows_disabled, ambient_light_disabled;
// Tek düzlemde ıslak taş sokak ve su; yansıma aynalanmış ikinci kameradan
#include "isik.gdshaderinc"
uniform sampler2D yansima : source_color, repeat_disable, filter_linear; uniform float yansima_var = 1.0;
uniform sampler2D su : repeat_disable, filter_linear; uniform sampler2D alb : source_color, filter_linear_mipmap_anisotropic; uniform sampler2D nor : filter_linear_mipmap;
uniform vec4 oyuncu = vec4(0.0); uniform vec3 oyuncu_renk = vec3(1.0, 0.6, 0.3); uniform vec4 yanki = vec4(0.0, 0.0, -1.0, 0.0); uniform vec3 iz = vec3(0.0); uniform vec4 golge[12];
varying vec3 wp;
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }
void fragment() {
	vec2 uv = (wp.xz + 240.0) / 480.0; float in_ = step(abs(wp.x), 240.0) * step(abs(wp.z), 240.0);
	float m = texture(su, uv).r, wa = mix(1.0, smoothstep(0.38, 0.62, m), in_); vec4 L4 = texture(g_isik, uv); vec3 L = L4.rgb * L4.rgb * 3.0 * in_; float ao = mix(1.0, L4.a, in_);
	vec3 v = CAMERA_POSITION_WORLD - wp; float dist = length(v); v /= dist; float lod = exp(-dist * 0.022), t = TIME;
	vec2 p1 = wp.xz * 0.5 + vec2(t * 0.42, t * 0.3), p2 = wp.xz * 1.6 + vec2(-t * 0.6, t * 0.45);
	vec2 rip = vec2(gurultu(p1) - 0.5 + (gurultu(p2) - 0.5) * 0.5 * lod, gurultu(p1 + 17.0) - 0.5 + (gurultu(p2 + 9.0) - 0.5) * 0.5 * lod);
	vec3 st = texture(alb, wp.xz * 0.22).rgb; vec3 sn = texture(nor, wp.xz * 0.22).rgb * 2.0 - 1.0; float eski = gurultu(wp.xz * 0.09); st *= mix(0.55, 1.1, eski);
	float gol = smoothstep(0.50, 0.68, gurultu(wp.xz * 0.15) + 0.24 * (gurultu(wp.xz * 0.8) - 0.4) + 0.12 * (1.0 - ao));
	// yağmur halkaları
	vec2 hc = wp.xz * 2.2, hi = floor(hc), hf = fract(hc) - 0.5; float hz = hash21(hi), ht = fract(t * 1.1 + hz * 7.0), hr = length(hf + (vec2(hash21(hi + 3.0), hash21(hi + 5.0)) - 0.5) * 0.4); float hal = sin((hr - ht * 0.45) * 50.0) * smoothstep(0.07, 0.0, abs(hr - ht * 0.45)) * (1.0 - ht) * step(0.45, hz) * lod;
	vec2 off = mix(sn.xy * 0.035 * lod * (1.0 - gol) + rip * 0.006 + hf * hal * 0.10 * gol, rip * 0.07 + hf * hal * 0.05, wa);
	vec3 R = mix(vec3(0.03, 0.09, 0.10), texture(yansima, vec2(SCREEN_UV.x + off.x, 1.0 - SCREEN_UV.y + off.y)).rgb, yansima_var);
	float fr = pow(1.0 - max(v.y, 0.0), mix(2.3, 3.0, wa)); float nl = clamp(0.85 + sn.x * 0.4 + sn.y * 0.3, 0.3, 1.4);
	float gg = 1.0; for (int i = 0; i < 12; i++) { float q = distance(wp.xz, golge[i].xy); gg *= 1.0 - golge[i].w * (1.0 - smoothstep(0.0, golge[i].z, q)); }
	vec3 c = st * (L * 1.5 + vec3(0.045, 0.085, 0.09)) * nl * mix(0.35, 1.0, ao) * gg; c = mix(c, c * 0.45, gol); c += R * mix(0.05 + 0.4 * fr, 0.2 + 0.75 * fr, gol) * mix(1.0, gg, 0.4);
	vec3 w = vec3(0.003, 0.026, 0.03) + L * vec3(0.045, 0.06, 0.06) + R * (0.2 + 0.78 * fr); w += smoothstep(0.34, 0.5, rip.x + rip.y) * vec3(0.04, 0.09, 0.09) * lod;
	c = mix(c, w, wa); float kenar = smoothstep(0.2, 0.4, m) * (1.0 - smoothstep(0.55, 0.75, m)) * in_; c = mix(c, vec3(0.34, 0.31, 0.27) * (L * 1.6 + 0.07), kenar * 0.8);
	float pd = distance(wp, oyuncu.xyz); c += (st + 0.02) * oyuncu_renk * oyuncu.w / (1.0 + pd * pd * 0.22) * gg;
	if (yanki.z > 0.0) c += vec3(0.12, 1.5, 1.25) * yanki.w * exp(-abs(distance(wp.xz, yanki.xy) - yanki.z) * 1.6);
	ALBEDO = vec3(0.0); ROUGHNESS = 1.0; EMISSION = c;
}
