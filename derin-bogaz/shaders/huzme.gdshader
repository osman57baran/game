shader_type spatial;
render_mode unshaded, blend_add, cull_disabled, depth_draw_never, shadows_disabled;
uniform float tur = 0.0; uniform vec3 renk = vec3(1.0, 0.55, 0.2); uniform float guc = 1.0; varying vec3 ic;
void vertex() { ic = INSTANCE_CUSTOM.rgb; }
void fragment() {
	if (tur < 0.5) { float f = pow(abs(dot(NORMAL, VIEW)), 2.2); ALBEDO = ic * f * pow(1.0 - UV.y, 1.4) * 0.16; } // lamba hüzmesi
	else if (tur < 1.5) ALBEDO = renk * pow(UV.y, 2.5) * 0.5 * guc; // görev ışığı
	else { float f = pow(1.0 - abs(dot(NORMAL, VIEW)), 2.2); ALBEDO = renk * (f + 0.04) * guc; } // kalkan
}
