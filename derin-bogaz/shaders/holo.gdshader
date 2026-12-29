shader_type spatial;
render_mode unshaded, blend_add, cull_disabled, depth_draw_never, shadows_disabled;
// Hologram reklamlar: denizanası, göz, balık, spektrum, sarmal, Sarnıç halkası
#include "isik.gdshaderinc"
varying vec3 wp; varying float sol;
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; float d = distance(CAMERA_POSITION_WORLD, wp); sol = smoothstep(4.0, 14.0, d) * smoothstep(210.0, 120.0, d); }
float ciz(float d, float w) { return exp(-abs(d) / w); }
void fragment() {
	float tr = floor(COLOR.r * 6.0), t = TIME * 0.7 + COLOR.g * 30.0; vec2 p = (UV - 0.5) * vec2(COLOR.b * 3.0, 1.0) * 2.0; p.y = -p.y;
	float gl = step(0.965, hash21(vec2(floor(TIME * 7.0), COLOR.g * 91.0))); p.x += gl * (hash21(vec2(floor(UV.y * 22.0), floor(TIME * 20.0))) - 0.5) * 0.5;
	vec3 c = vec3(0.0); vec3 A = vec3(0.05, 0.62, 1.0), B = vec3(1.0, 0.07, 0.30), C = vec3(0.55, 0.18, 1.0), D = vec3(1.0, 0.45, 0.1);
	if (tr < 0.5) { // denizanası
		vec2 q = p; q.y -= 0.25 + sin(t * 1.4) * 0.10; float ge = 0.42 + 0.05 * sin(t * 2.8), r = length(q / vec2(ge, 0.36)); float ku = step(0.0, q.y);
		c += A * ku * (ciz(r - 1.0, 0.06) * 1.6 + smoothstep(1.0, 0.2, r) * 0.25 + ciz(fract(r * 3.0) - 0.5, 0.06) * 0.25 * step(r, 1.0)); c += C * ciz(q.y + 0.02 * sin(q.x * 30.0), 0.02) * step(abs(q.x), ge);
		for (int i = 0; i < 7; i++) { float x = (float(i) - 3.0) * 0.12, uz = 0.7 + 0.2 * sin(float(i) * 2.3); float s = x + sin(q.y * 7.0 + t * 3.0 + float(i)) * 0.05 * -q.y * 2.0; c += mix(C, B, fract(float(i) * 0.37)) * ciz(q.x - s, 0.010) * smoothstep(-uz, -uz + 0.4, q.y) * step(q.y, 0.0) * 1.1; }
	} else if (tr < 1.5) { // göz
		vec2 q = p; float ac = 0.42 * (1.0 - 0.95 * smoothstep(0.96, 1.0, sin(t * 0.9))); float k = ac * (1.0 - q.x * q.x / 0.72); c += B * (ciz(abs(q.y) - k, 0.018) * step(abs(q.x), 0.85)) * 1.5; vec2 m = q - vec2(sin(t * 0.6) * 0.2, 0.0); float r = length(m), ic = step(abs(q.y), k) * step(abs(q.x), 0.85), a = atan(m.y, m.x);
		c += ic * (D * ciz(r - 0.30, 0.02) * 1.4 + B * step(r, 0.30) * step(0.11, r) * (0.25 + 0.75 * step(0.5, fract(a * 6.0 + sin(r * 40.0 - t * 4.0) * 0.2))) + vec3(1.0) * ciz(r - 0.11, 0.01));
		for (int i = 0; i < 5; i++) c += B * 0.5 * ciz(abs(q.y) - 0.62 - float(i) * 0.07, 0.006) * step(fract(q.x * (2.0 + float(i)) + t * 0.3), 0.6);
	} else if (tr < 2.5) { // balık
		vec2 q = p; q.x += sin(t * 0.5) * 0.15; q.y += sin(t) * 0.05; float yu = sin(q.x * 4.0 - t * 5.0) * 0.07 * smoothstep(0.6, -0.7, q.x); q.y += yu; float w = 0.27 * sqrt(max(0.0, 1.0 - pow((q.x - 0.12) / 0.62, 2.0))); float ku = q.x < -0.42 ? (abs(q.y) - (-0.40 - q.x) * 0.95) : 9.0; float g = step(abs(q.y), w) * step(-0.5, q.x);
		c += A * (ciz(abs(q.y) - w, 0.015) * step(0.01, w) * 1.4 + g * (0.12 + 0.55 * smoothstep(0.42, 0.5, abs(fract(q.x * 9.0 + 0.5 * step(0.5, fract(q.y * 7.0))) - 0.5)))); c += B * (ciz(ku, 0.02) + 0.3 * step(ku, 0.0)) * step(-0.80, q.x) * step(q.x, -0.42); c += vec3(1.0) * ciz(length(q - vec2(0.52, 0.06)) - 0.03, 0.012);
		for (int i = 0; i < 6; i++) { vec2 b = vec2(0.75 + 0.1 * sin(float(i) * 3.0), fract(float(i) * 0.37 + t * 0.16) * 1.8 - 0.8); c += A * ciz(length(p - b) - 0.03, 0.008) * 0.8; }
	} else if (tr < 3.5) { // spektrum
		float x = floor(p.x * 14.0), h = 0.12 + 0.75 * gurultu(vec2(x * 0.7, t * 2.2)) * exp(-x * x * 0.02); float fx = step(0.18, fract(p.x * 14.0)), fy = step(0.25, fract(p.y * 22.0)); c += mix(C, B, clamp(abs(p.y) * 1.4, 0.0, 1.0)) * fx * fy * step(abs(p.y), h * 0.8); c += vec3(1.0) * ciz(p.y, 0.006) * 0.7;
	} else if (tr < 4.5) { // sarmal
		for (int i = 0; i < 2; i++) { float f = t * 1.6 + p.y * 5.5 + float(i) * 3.14159; float x = sin(f) * 0.4, de = 0.55 + 0.45 * cos(f); c += (i == 0 ? A : B) * ciz(p.x - x, 0.018) * de * 1.5; }
		float y = floor(p.y * 9.0) / 9.0 + 0.05, w = abs(sin(t * 1.6 + y * 5.5)) * 0.4; c += C * ciz(p.y - y, 0.007) * step(abs(p.x), w) * 0.9;
	} else { // Sarnıç halkası
		float r = length(p), a = atan(p.y, p.x); c += B * ciz(r - 0.62, 0.018) * step(0.12, fract(a * 1.909 + t * 0.25)) * 1.5; c += D * ciz(r - 0.50, 0.007) * step(0.4, fract(a * 9.55 - t * 0.4)); vec2 q = p; for (int i = 0; i < 3; i++) { float y = -0.16 + float(i) * 0.16; c += B * ciz(q.y - y - sin(q.x * 9.0 + t * 2.0 + float(i)) * 0.05, 0.016) * step(abs(q.x), 0.36) * 1.4; }
	}
	c *= 0.72 + 0.28 * sin(UV2.y * 42.0 - TIME * 5.0); vec2 k = abs(UV - 0.5); float ce = smoothstep(0.5, 0.485, max(k.x, k.y)); c += A * 0.10 * smoothstep(0.47, 0.5, max(k.x, k.y)) * step(0.36, min(k.x, k.y)); c += vec3(0.01, 0.025, 0.045); c *= ce;
	ALBEDO = c * sol * 1.25;
}
