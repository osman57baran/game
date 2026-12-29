shader_type spatial;
render_mode cull_disabled;
// Söve, balkon, çatı, tente ve kubbeler
#include "isik.gdshaderinc"
uniform sampler2D alb : source_color, filter_linear_mipmap;
uniform sampler2D nor : hint_normal, filter_linear_mipmap;
uniform float olcek = 0.35; uniform float ruf = 0.7; uniform float metal = 0.0; uniform float kumas = 0.0;
varying vec3 wp; varying vec3 wn;
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; wn = NORMAL; if (kumas > 0.5) VERTEX.y += sin(TIME * 2.3 + wp.x * 1.7 + wp.z) * 0.03 * step(wp.y, 3.0); }
void fragment() {
	vec3 t = texture(alb, UV2 * olcek).rgb; float g = dot(t, vec3(0.33)) * 2.6; vec3 a = COLOR.rgb * mix(1.0, g, 0.75);
	if (kumas > 0.5) a *= mix(1.0, 0.42, step(0.5, fract(UV2.x * 1.6)));
	NORMAL_MAP = texture(nor, UV2 * olcek).rgb; NORMAL_MAP_DEPTH = 0.7;
	vec4 L = kent_isigi(wp, wn); float yuk = clamp(0.8 - wn.y * 0.35, 0.3, 1.2);
	ALBEDO = a * mix(0.6, 1.0, L.a); ROUGHNESS = ruf; METALLIC = metal; EMISSION = a * L.rgb * yuk * 1.35; AO = L.a;
}
