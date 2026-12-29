shader_type spatial;
render_mode unshaded, blend_add, cull_disabled, depth_draw_never, shadows_disabled;
// Namlu alevi: önden yıldız, yandan alev dili
varying float tur;
void vertex() { tur = UV2.x; }
void fragment() {
	vec2 p = UV - 0.5; float a;
	if (tur < 0.5) { float r = length(p) * 2.0, g = atan(p.y, p.x); a = smoothstep(0.55 + 0.45 * pow(abs(cos(g * 2.5)), 5.0), 0.0, r) + smoothstep(0.35, 0.0, r); }
	else { float w = 0.42 * sin(pow(UV.y, 0.55) * 3.1) * (0.8 + 0.2 * sin(UV.y * 26.0)); a = smoothstep(w, w * 0.2, abs(p.x)) * (1.0 - UV.y); }
	ALBEDO = mix(vec3(1.0, 0.28, 0.05), vec3(1.0, 0.86, 0.6), clamp(a * 1.1, 0.0, 1.0)) * a * 5.0;
}
