shader_type spatial;
#include "isik.gdshaderinc"
uniform sampler2D alb : source_color, filter_linear_mipmap; uniform sampler2D nor : hint_normal, filter_linear_mipmap; uniform sampler2D arm : hint_default_white, filter_linear_mipmap;
varying vec3 wp; varying vec3 wn;
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; wn = normalize(mat3(MODEL_MATRIX) * NORMAL); }
void fragment() { vec3 a = texture(alb, UV).rgb, m = texture(arm, UV).rgb; NORMAL_MAP = texture(nor, UV).rgb; vec4 L = kent_isigi(wp, wn * 0.4);
	ALBEDO = a; ROUGHNESS = m.g * 0.8; METALLIC = m.b * 0.8; EMISSION = a * (1.0 - m.b * 0.5) * L.rgb * (0.95 + wn.y * 0.2) * 1.3; }
