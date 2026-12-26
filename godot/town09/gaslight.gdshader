shader_type spatial;
render_mode unshaded, blend_add, cull_disabled, depth_draw_never, fog_disabled, shadows_disabled;
uniform float lightness=.1;
uniform bool beacon=false;
void vertex(){
	vec3 pos=(MODELVIEW_MATRIX*vec4(0.,0.,0.,1.)).xyz;
	pos.xy+=VERTEX.xy;
	pos.z+=beacon?2.3:.13;
	VERTEX=pos;
	POSITION=PROJECTION_MATRIX*vec4(pos,1.);
}
void fragment(){
	float r=length(UV-.5)*2.;
	float fall=pow(max(0.,1.-r),3.8);
	float distance_fade=1.-smoothstep(21.,50.,length(VERTEX));
	if(beacon){
		vec2 from=normalize(CAMERA_POSITION_WORLD.xz-vec2(12.,-142.));
		float angle=TIME*.393;
		float lens=pow(max(0.,dot(from,vec2(cos(angle),sin(angle)))),24.);
		distance_fade=(.59+1.35*lens)*(1.-smoothstep(100.,185.,length(VERTEX)));
		float bar=pow(max(0.,1.-r),2.)*exp(-pow(abs(UV.y-.5)*69.,2.));
		fall+=bar*.48*(.08+lens);
	}
	ALBEDO=vec3(1.,.59,.218);
	ALPHA=(fall*.62+.32*exp(-r*r*71.))*lightness*distance_fade;
}
