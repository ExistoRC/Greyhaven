shader_type spatial;
render_mode cull_disabled;
varying vec3 pos;
void vertex(){
	vec2 p=(MODEL_MATRIX*vec4(VERTEX,1.0)).xz;
	VERTEX.y+=sin(p.y*1.65+p.x*.58+TIME)*.073+sin(p.x*.88-TIME*1.27)*.091;
	pos=(MODEL_MATRIX*vec4(VERTEX,1.0)).xyz;
}
void fragment(){
	vec2 uv=pos.xz;
	float n=sin(uv.y*1.69+uv.x*.61+TIME)*.26+cos(uv.x*.84-TIME*1.19)*.25;
	n+=cos(uv.y*5.7-uv.x*1.8+TIME*1.7+sin(uv.x*9.+uv.y*7.))*.2;
	n+=.09*sin(uv.x*24.+uv.y*27.+TIME*2.);
	vec3 norm=normalize(vec3(n*.34,1.,n*.48));
	NORMAL=normalize(mat3(VIEW_MATRIX)*norm);
	float glint=smoothstep(.55,.83,n);
	ALBEDO=mix(vec3(.018,.071,.088),vec3(.16,.292,.316),.46+n*.6)+vec3(glint*.26);
	METALLIC=.16;
	ROUGHNESS=.229;
}
