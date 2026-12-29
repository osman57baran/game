shader_type spatial;
render_mode unshaded, shadows_disabled;
uniform sampler2D atlas : source_color, filter_linear_mipmap_anisotropic; uniform float tabela = 0.0; uniform float guc = 2.4;
void fragment() {
	vec3 c = COLOR.rgb;
	if (tabela > 0.5) { c = texture(atlas, UV).rgb; float s = COLOR.a, k = 1.0; if (s > 0.86) k = 0.35 + 0.65 * step(0.12, fract(sin(floor(TIME * 9.0) + s * 91.0) * 437.5)); c *= k * (0.92 + 0.08 * sin(UV2.y * 160.0 - TIME * 4.0)); ALBEDO = c * mix(2.0, 0.85, smoothstep(0.25, 0.6, textureLod(atlas, UV, 5.0).g + textureLod(atlas, UV, 5.0).r * 0.4)); }
	else ALBEDO = c * guc * COLOR.a;
}
