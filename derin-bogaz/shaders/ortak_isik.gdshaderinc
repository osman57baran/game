// Kişi malzemelerinin kent ışığıyla aydınlanması
vec3 kisi_isik(vec3 a, vec3 wp, vec3 wn, vec3 n, float sar) {
	vec4 L = kent_isigi(wp, wn * 0.7);
	// ışığın geldiği yönü ışık haritasının eğiminden bul: yüzler düz boyanmasın
	vec2 uv = (wp.xz + 240.0) / 480.0; float e = 0.0042;
	float x1 = dot(textureLod(g_isik, uv + vec2(e, 0.0), 1.0).rgb, vec3(1.0)), x0 = dot(textureLod(g_isik, uv - vec2(e, 0.0), 1.0).rgb, vec3(1.0));
	float z1 = dot(textureLod(g_isik, uv + vec2(0.0, e), 1.0).rgb, vec3(1.0)), z0 = dot(textureLod(g_isik, uv - vec2(0.0, e), 1.0).rgb, vec3(1.0));
	vec3 d = normalize(vec3((x1 - x0) * 2.2, 0.55, (z1 - z0) * 2.2));
	float k = clamp((dot(n, d) + sar) / (1.0 + sar), 0.0, 1.0);
	float my = max(L.r, max(L.g, L.b)); vec3 l = mix(L.rgb, vec3(dot(L.rgb, vec3(0.33))), 0.22) / (1.0 + 0.75 * my); // yüzler ışıkta yanmasın
	return a * l * (0.14 + 1.30 * k * k) * 1.15;
}
