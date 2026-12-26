shader_type spatial;
render_mode cull_disabled;
// Keep moving wave detail below the size of an on-screen pixel from aliasing.
uniform vec3 marine_haze : source_color=vec3(.62,.75,.8);
uniform vec3 vault : source_color=vec3(.22,.43,.5);
uniform vec3 sunlight=vec3(-.4,.6,.7);
uniform float dusk=0.;
uniform float dark=0.;
uniform float fine=1.;
varying vec3 pos;

void vertex(){
	vec2 p=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
	VERTEX.y+=.11*sin(dot(p,vec2(.345,.555))+TIME*1.28)+.061*sin(dot(p,vec2(-.52,.21))-TIME*.83);
	pos=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
}

void fragment(){
	vec2 p=pos.xz;
	vec3 eye=normalize(CAMERA_POSITION_WORLD-pos);
	float wind=sin(dot(p,vec2(.345,.555))+TIME*1.28);
	float broad=sin(dot(p,vec2(-.52,.21))-TIME*.83);
	float small=1.-smoothstep(.04,.47,length(fwidth(p)));
	vec2 tilt=.057*vec2(.63,1.)*cos(dot(p,vec2(.345,.555))+TIME*1.28);
	tilt+=.032*vec2(-1.,.41)*cos(dot(p,vec2(-.52,.21))-TIME*.83);
	float ripple=cos(dot(p,vec2(1.73,4.9))+TIME*2.3+wind*1.91);
	tilt+=.093*vec2(.44,1.)*ripple*(.43+.57*small);
	if(fine>.5) {
		tilt+=.065*vec2(-1.,.6)*sin(dot(p,vec2(-3.,1.82))+TIME*1.84+1.83*broad);
		tilt+=.049*vec2(.48,-1.)*sin(dot(p,vec2(14.,17.))-TIME*3.22+2.*ripple)*small;
	}
	vec3 normal=normalize(vec3(-tilt.x,1.,-tilt.y));
	NORMAL=normalize(mat3(VIEW_MATRIX)*normal);
	vec3 ray=reflect(-eye,normal);
	float rim=pow(1.-clamp(dot(eye,normal),0.,1.),4.4);
	float foam=wind*.58+broad*.37+ripple*.16;
	vec3 waterbody=mix(vec3(.021,.092,.117),vec3(.087,.257,.244),clamp(.44+.42*foam,0.,1.));
	vec3 horizon=mix(marine_haze,vault,smoothstep(.035,.65,abs(ray.y)));
	float sun=clamp(dot(ray,normalize(sunlight)),0.,1.);
	vec3 glitter=mix(mix(vec3(1.,.91,.68),vec3(1.,.49,.18),dusk),vec3(.46,.64,1.),dark);
	float bank=length((p-vec2(12.,-142.))/vec2(9.6,8.6));
	float foamline=1.-smoothstep(.0,.134,abs(bank-1.04-.057*ripple-.04*wind));
	float silver=smoothstep(.86,1.08,foam)*small+foamline*.6;
	ALBEDO=waterbody+vec3(.32,.36,.34)*silver;
	ROUGHNESS=.32+.14*(1.-small);
	METALLIC=.27;
	SPECULAR=.25;
	// One local light on the real beacon. Its broken reflection moves as
	// the player goes around the pier. There is no second viewport.
	vec3 towards=normalize(vec3(12.,17.65,-142.)-pos);
	float lamp=pow(max(dot(towards,ray),0.),214.);
	EMISSION=horizon*(.046+rim*.176)+glitter*(pow(sun,213.)*.55+pow(sun,42.)*.089)
		+vec3(1.,.45,.112)*lamp*(.09+.76*dark);
}
