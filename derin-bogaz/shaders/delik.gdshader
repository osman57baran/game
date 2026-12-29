shader_type spatial;
render_mode blend_mix, cull_disabled, depth_draw_never, shadows_disabled, unshaded;
// Mermi deliği (r=0) ve kan izi (r=1)
#include "isik.gdshaderinc"
varying vec4 c;
void vertex() { c = INSTANCE_CUSTOM; }
void fragment() {
	vec2 p = (UV - 0.5) * 2.0; float a = atan(p.y, p.x), n = gurultu(vec2(a * 2.2 + c.g * 40.0, c.g * 9.0)), r = length(p);
	if (c.r > 0.5) { float k = 0.55 + 0.35 * n; ALBEDO = mix(vec3(0.05, 0.002, 0.004), vec3(0.11, 0.006, 0.01), gurultu(UV * 6.0)); ALPHA = 0.88 * smoothstep(k, k - 0.10, r); }
	else { float g = step(0.0, 1.0); ALBEDO = mix(vec3(0.004), vec3(0.16, 0.16, 0.17), smoothstep(0.18, 0.42, r)) ; ALPHA = max(smoothstep(0.34, 0.22, r), 0.55 * smoothstep(0.55 + 0.45 * n, 0.2, r)) * g; }
}
