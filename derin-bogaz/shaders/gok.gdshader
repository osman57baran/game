shader_type sky;
// Kırık ay, yıldızlar ve çökmüş kubbenin kaburgaları
float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.0), f.x), f.y); }
float fb(vec2 p) { return n(p) * 0.5 + n(p * 2.1 + 3.0) * 0.27 + n(p * 4.3 + 7.0) * 0.14 + n(p * 8.7) * 0.08; }
void sky() {
	vec3 v = EYEDIR; float y = max(v.y, 0.0); vec3 c = mix(vec3(0.05, 0.155, 0.17), vec3(0.005, 0.02, 0.03), pow(y, 0.45));
	c += vec3(0.36, 0.09, 0.045) * exp(-y * 6.5) * (0.4 + 0.6 * dot(normalize(v.xz + 1e-4), vec2(0.707, -0.707)));
	vec2 q = v.xz / (y + 0.22) * 1.7; float cl = fb(q + fb(q * 0.7) * 1.5);
	vec2 s = floor(v.xz / (y + 0.2) * 420.0); c += step(0.9978, h(s)) * smoothstep(0.15, 0.5, y) * 0.6 * (1.0 - smoothstep(0.4, 0.6, cl));
	vec3 m = normalize(vec3(0.42, 0.40, -0.80)), mx = normalize(cross(vec3(0, 1, 0), m)), my = cross(m, mx); vec2 p = vec2(dot(v, mx), dot(v, my)) / 0.165;
	if (dot(v, m) > 0.0) {
		float cr = p.x * 0.9 + p.y * 0.35 + 0.2 * n(p * 5.0) + 0.05 * n(p * 19.0), sh = step(0.36, cr); vec2 pp = p - sh * vec2(0.17, 0.08); float r = length(pp), gap = smoothstep(0.03, 0.06, abs(cr - 0.36));
		float disk = smoothstep(1.0, 0.98, r) * gap, cra = fb(pp * 3.0 + 3.0); float kr = 0.0; for (int i = 0; i < 7; i++) { vec2 cc = vec2(h(vec2(float(i), 1.0)), h(vec2(float(i), 2.0))) * 1.5 - 0.75; float d = length(pp - cc) / (0.07 + 0.16 * h(vec2(float(i), 3.0))); kr += smoothstep(1.15, 1.0, d) * smoothstep(0.75, 1.0, d) * 0.35 - smoothstep(1.0, 0.7, d) * 0.13; }
		c = mix(c, vec3(1.0, 0.80, 0.60) * clamp(0.06 + 0.85 * cra + kr, 0.05, 0.9) * (1.1 - 0.5 * r) * 0.62, disk); c += vec3(0.5, 0.25, 0.14) * exp(-max(length(p) - 0.9, 0.0) * 2.0) * 0.38;
		for (int i = 0; i < 9; i++) { vec2 cc = vec2(0.55 + 0.5 * h(vec2(float(i), 5.0)), 0.9 - 0.25 * float(i)); float d = length(p - cc) - 0.018 - 0.035 * h(vec2(float(i), 6.0)); c = mix(c, vec3(0.9, 0.7, 0.52) * 0.8, smoothstep(0.012, 0.0, d)); }
	}
	c = mix(c, c * 0.35 + vec3(0.045, 0.085, 0.085) + vec3(0.2, 0.09, 0.05) * exp(-length(p) * 0.8) * step(0.0, dot(v, m)), smoothstep(0.42, 0.78, cl) * smoothstep(0.02, 0.25, y) * 0.8);
	float a = atan(v.z, v.x) * 12.0 / 3.14159, el = asin(clamp(v.y, -1.0, 1.0)) * 9.0; float rib = smoothstep(0.045, 0.02, abs(fract(a) - 0.5)), hoop = smoothstep(0.04, 0.02, abs(fract(el) - 0.5)), kapi = smoothstep(0.02, 0.0, abs(abs(fract(a * 2.0) - 0.5) - abs(fract(el * 1.0) - 0.5)) - 0.012) * 0.6;
	float br = smoothstep(0.45, 0.56, n(vec2(a * 0.6, el * 0.8) + 7.0)); c = mix(c, vec3(0.012, 0.03, 0.034), max(max(rib, hoop), kapi) * br * smoothstep(0.14, 0.32, y) * 0.9);
	COLOR = c;
}
