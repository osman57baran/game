shader_type spatial;
render_mode unshaded, blend_mix, cull_disabled, depth_draw_never, shadows_disabled;
// Mazgal buharı: kameraya dönük, kent ışığını alır
#include "isik.gdshaderinc"
varying vec3 L; varying float s;
void vertex() {
	vec3 o = MODEL_MATRIX[3].xyz; float b = length(MODEL_MATRIX[0].xyz); s = fract(o.x * 3.7 + o.z * 1.9);
	MODELVIEW_MATRIX = VIEW_MATRIX * mat4(INV_VIEW_MATRIX[0] * b, INV_VIEW_MATRIX[1] * b, INV_VIEW_MATRIX[2] * b, MODEL_MATRIX[3]);
	L = kent_isigi(vec3(o.x, min(o.y, 3.0), o.z), vec3(0.0)).rgb;
}
void fragment() {
	vec2 p = UV - 0.5; float r = length(p) * 2.0, n = gurultu(UV * 3.0 + s * 9.0 + TIME * 0.12) * 0.65 + gurultu(UV * 7.0 - s) * 0.35;
	ALBEDO = L * 0.75 + vec3(0.03, 0.035, 0.07); ALPHA = COLOR.a * smoothstep(1.0, 0.1, r + (n - 0.5) * 0.8) * 0.8 * smoothstep(0.6, 2.2, -VERTEX.z);
}
