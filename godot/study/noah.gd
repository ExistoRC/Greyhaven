extends Node3D

const Face = preload("res://study/portrait.gd")
const Coat = preload("res://study/uniform.gd")
const Mail = preload("res://study/satchel.gd")
const Cap = preload("res://study/kepi.gd")

func _init() -> void:
	name = "Noah"
	var uniform := Node3D.new()
	uniform.name = "Uniform"
	add_child(uniform)
	Coat.new().dress(uniform)
	var bag := Node3D.new()
	bag.name = "Satchel"
	add_child(bag)
	Mail.new().fit(bag)
	var pivot := Node3D.new()
	pivot.name = "Head"
	add_child(pivot)
	pivot.position = Vector3(0,1.54,.018)
	var head := Node3D.new()
	head.name="Portrait"
	pivot.add_child(head)
	head.position = -pivot.position
	Face.new().sculpt(head)
	Cap.new().sew(head)
	pivot.rotation_degrees = Vector3(5,-1,3.5)
