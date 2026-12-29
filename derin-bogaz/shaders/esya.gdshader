shader_type spatial;
#include "isik.gdshaderinc"
uniform sampler2D alb : source_color, filter_linear_mipmap; uniform sampler2D nor : hint_normal, filter_linear_mipmap; uniform sampler2D arm : hint_default_white, filter_linear_mipmap; uniform sampler2D isi : source_color, hint_default_black, filter_linear_mipmap; uniform float parla = 3.4; uniform float yalniz = 0.0;
varying vec3 wp; varying vec3 wn;
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; wn = normalize(mat3(MODEL_MATRIX) * NORMAL); }
void fragment() { vec3 a = texture(alb, UV).rgb, m = texture(arm, UV).rgb; NORMAL_MAP = texture(nor, UV).rgb; vec4 L = kent_isigi(wp, wn * 0.4);
	float ao = mix(0.35, 1.0, m.r); vec3 nw = normalize(mat3(INV_VIEW_MATRIX) * NORMAL); float fr = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 4.0); AO = m.r; a *= mix(0.7, 1.0, m.r); ALBEDO = a; ROUGHNESS = m.g * 0.8; METALLIC = m.b * 0.8; EMISSION = a * (1.0 - m.b * 0.5) * L.rgb * (0.95 + wn.y * 0.2) * 1.3 * ao + texture(isi, UV).rgb * parla + (L.rgb * 0.35 + vec3(0.03, 0.04, 0.08)) * fr * (1.0 - m.g * 0.7) * ao; }
