shader_type spatial;
render_mode unshaded, blend_mix, depth_draw_never, cull_disabled;

// Soft shadows in the pool of light immediately under a coat and boots.
void fragment() {
	vec2 p = UV * 2.0 - 1.0;
	float falloff = 1.0 - smoothstep(0.08, 1.0, length(p));
	ALBEDO = vec3(0.023, 0.014, 0.010);
	ALPHA = falloff * 0.54;
}
