shader_type spatial;
render_mode unshaded, blend_mix, cull_disabled, depth_draw_never, shadows_disabled;
// Duman, toz ve kan sisi (renk + saydamlık: INSTANCE_CUSTOM)
#include "isik.gdshaderinc"
varying vec4 c; varying vec2 s;
void vertex() { c = INSTANCE_CUSTOM; s = MODEL_MATRIX[3].xz * 0.7; }
void fragment() {
	vec2 p = UV - 0.5; float r = length(p) * 2.0; float n = gurultu(UV * 3.2 + s) * 0.65 + gurultu(UV * 7.5 - s) * 0.35;
	ALBEDO = c.rgb * (0.75 + 0.5 * n); ALPHA = c.a * smoothstep(1.0, 0.15, r + (n - 0.5) * 0.9);
}
