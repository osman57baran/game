// Kentin önceden hesaplanmış lamba ışığı: rgb = karekök ölçekli renk, a = kapanma
global uniform sampler2D g_isik : repeat_disable, filter_linear_mipmap;
vec4 kent_isigi(vec3 wp, vec3 n) {
	vec4 t = textureLod(g_isik, (wp.xz + n.xz * 0.9 + 240.0) / 480.0, 0.0);
	float in_ = step(abs(wp.x), 240.0) * step(abs(wp.z), 240.0);
	vec3 l = t.rgb * t.rgb * 3.0;
	l /= 1.0 + 0.42 * max(l.r, max(l.g, l.b)); // aşırı parlaklığı yumuşat
	return vec4(l * exp(-max(wp.y - 3.6, 0.0) * 0.13) * in_, mix(1.0, t.a, in_ * exp(-wp.y * 0.25)));
}
float hash21(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float gurultu(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + 1.0), f.x), f.y); }
