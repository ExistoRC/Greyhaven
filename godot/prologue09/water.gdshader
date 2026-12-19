shader_type spatial;
render_mode cull_disabled;
uniform float seconds;
uniform float swell = .17;
uniform vec4 brine : source_color = vec4(.066,.17,.20,1.);
varying vec3 p;

float wave(vec2 a) {
	return sin(a.x*1.9+a.y+.92*seconds)*.55+sin(a.y*4.5-1.43*seconds+.25*a.x)*.25
		+sin(a.x*6.-a.y*3.+1.81*seconds)*.12;
}
void vertex(){
	p=VERTEX;
	VERTEX.y+=wave(p.xz)*swell;
}
void fragment(){
	vec2 a=p.xz;
	float w=wave(a);
	float x=w-wave(a+vec2(.035,0.));
	float y=w-wave(a+vec2(0.,.035));
	vec2 ripple=vec2(sin(a.x*18.+seconds*3.),sin(a.y*28.+seconds*3.8+a.x*3.));
	vec3 normal=normalize(vec3(x*6.+ripple.x*.047,1.,y*7.+ripple.y*.09));
	NORMAL=normalize((VIEW_MATRIX*vec4(normal,0.)).xyz);
	float fres=pow(1.-clamp(dot(NORMAL,VIEW),0.,1.),3.);
	ALBEDO=brine.rgb+vec3(.026,.06,.072)*(w+.7);
	EMISSION=fres*vec3(.13,.25,.33)+vec3(.09,.16,.15)*smoothstep(.72,.95,w);
	ROUGHNESS=.22;
	METALLIC=.26;
}
