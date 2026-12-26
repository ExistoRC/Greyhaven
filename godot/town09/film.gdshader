shader_type spatial;
render_mode unshaded, fog_disabled, cull_disabled, depth_draw_never, depth_test_disabled, shadows_disabled;
uniform sampler2D ink : hint_screen_texture, filter_linear, repeat_disable;
uniform sampler2D zbuf : hint_depth_texture, filter_nearest, repeat_disable;
uniform float shade=1.;
uniform float dark=0.;
void vertex(){
	POSITION=vec4(VERTEX.xy,1.,1.);
}
// Perspective reverse-Z, positive view metres. Work in device depth until the
// last divide so the compatibility backend keeps precision at the far plane.
float metres(sampler2D buffer_z,vec2 p,vec2 coeff){
	float r=texture(buffer_z,p).r;
	return 1./max(0.0001,r*coeff.x+coeff.y);
}
float crease(sampler2D buffer_z,vec2 uv,vec2 dx,float z,vec2 coeff,float radius){
	float a=(z-metres(buffer_z,uv+dx,coeff))/radius;
	float b=(z-metres(buffer_z,uv-dx,coeff))/radius;
	float band=1.-smoothstep(1.1,3.0,max(abs(a),abs(b)));
	return smoothstep(.098,1.04,min(a,1.)+min(b,1.))*band;
}
void fragment(){
	vec2 uv=SCREEN_UV;
	vec3 c=texture(ink,uv).rgb;
	#if CURRENT_RENDERER == RENDERER_COMPATIBILITY
	vec2 co=vec2(2.*INV_PROJECTION_MATRIX[2].w,INV_PROJECTION_MATRIX[3].w-INV_PROJECTION_MATRIX[2].w);
	#else
	vec2 co=vec2(INV_PROJECTION_MATRIX[2].w,INV_PROJECTION_MATRIX[3].w);
	#endif
	float z=metres(zbuf,uv,co);
	if(shade>.5 && z<49.){
		float width=clamp(.048*VIEWPORT_SIZE.y/z,1.5,12.);
		vec2 d=vec2(width)/VIEWPORT_SIZE;
		float radius=max(.012,z*d.y);
		float obscured=crease(zbuf,uv,vec2(d.x,0.),z,co,radius)+crease(zbuf,uv,vec2(0.,d.y),z,co,radius);
		obscured+=crease(zbuf,uv,d*.48,z,co,.65*radius)+crease(zbuf,uv,d*vec2(-.48,.48),z,co,.65*radius);
		obscured+=.72*(crease(zbuf,uv,vec2(d.x*.28,0.),z,co,radius*.42)+crease(zbuf,uv,vec2(0.,d.y*.28),z,co,radius*.42));
		c*=1.-min(.26,.07*obscured)*(1.-smoothstep(29.,49.,z));
	}
	float l=dot(c,vec3(.233,.684,.083));
	float hot=smoothstep(.42,.98,l);
	vec3 low=mix(vec3(.007,.017,.021),vec3(.020,.023,.029),dark);
	c=mix(vec3(l),c,.93);
	c=(c-.37)*(1.075-.04*dark)+.37+low*(1.-hot);
	c*=mix(vec3(.966,1.014,1.039),vec3(1.029,1.002,.94),hot);
	c=mix(c,vec3(.91,.84,.69)+(c-.89)*.57,vec3(hot*.13));
	vec2 v=(uv-.5)*vec2(1.24,1.);
	float edge=smoothstep(.04,.66,dot(v,v));
	c*=1.-.195*edge;
	float grain=fract(52.982*fract(dot(FRAGCOORD.xy,vec2(.06711056,.00583715))));
	ALBEDO=max(vec3(.002),c+(grain-.5)*.009);
}
