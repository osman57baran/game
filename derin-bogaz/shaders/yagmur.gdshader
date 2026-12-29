shader_type spatial;
render_mode unshaded, blend_add, cull_disabled, depth_draw_never, shadows_disabled;
varying float a;
void vertex() {
	vec3 c = CAMERA_POSITION_WORLD, p = VERTEX; p.y -= TIME * 21.0; p.x += TIME * 1.5; vec3 q = mod(p - c + vec3(22.0, 8.0, 22.0), vec3(44.0, 24.0, 44.0)) - vec3(22.0, 8.0, 22.0) + c;
	vec3 s = normalize(cross(q - c, vec3(0.0, 1.0, 0.0))); q += s * (UV.x - 0.5) * 0.013 + vec3(-0.03, 0.55, 0.0) * UV.y; a = smoothstep(22.0, 5.0, length(q - c)) * smoothstep(0.6, 2.0, length(q - c)) * step(0.0, q.y); POSITION = PROJECTION_MATRIX * VIEW_MATRIX * vec4(q, 1.0);
}
void fragment() { ALBEDO = vec3(0.4, 0.62, 0.6) * 0.2 * a; }
