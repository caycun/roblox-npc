export * from "./client";
export * from "./shared";

import { HttpService, ReplicatedStorage, Workspace } from "@rbxts/services"
import { NPCMessage } from "./shared";

let NPCManager = ReplicatedStorage.FindFirstChild("NPCManager") as RemoteEvent;
if (!NPCManager) {
    NPCManager = new Instance("RemoteEvent");
    NPCManager.Name = "NPCManager";
    NPCManager.Parent = ReplicatedStorage;
}

export class NPC {
	private referencePart: Part;
	private player: Player;
	private id: string;

	constructor(player: Player, id: string, template: Model, startPosition: Vector3) {
		print(player, id, template, startPosition)
		this.id = id;
		this.player = player;
	
		const refPart = new Instance("Part");
        refPart.Anchored = true;
        refPart.CanCollide = false;
        refPart.Transparency = 0.5;
        refPart.Size = new Vector3(1, 1, 1);
        refPart.Parent = Workspace;

		this.referencePart = refPart
        refPart.Position = startPosition;

		NPCManager.FireClient(player, NPCMessage.Spawn, template, startPosition, id)
	}

	public getReferencePart(): Part {
		return this.referencePart;
	}

	public getId(): string {
		return this.id;
	}

	public getPosition(): Vector3 {
		return this.referencePart.Position;
	}

	public moveTo(position: Vector3) {
		this.referencePart.Position = position

		NPCManager.FireClient(this.player, NPCMessage.MoveTo, this.id, position)
	}

	public moveWithPathfinding(position: Vector3, callback?: () => void) {

		NPCManager.FireAllClients(NPCMessage.MoveWithPathfinding, this.id, position)
		  if (callback) {
        	const distance = this.referencePart.Position.sub(position).Magnitude;

        	const speed = 8;

        	const timeToReach = distance / speed;

        	task.delay(timeToReach, callback);

		this.referencePart.Position = position
    }
	}

	public destroy() {
		this.referencePart.Destroy()
		NPCManager.FireClient(this.player, NPCMessage.Destroy, this.id)
	}

}

export class NPCCollection {
	private npcs = new Map<string, NPC>();
	private player: Player;

	constructor(player: Player, collectionId?: string) {
		this.player = player;
	}

	public create(templateModel: Model, position: Vector3): NPC {
		const id = HttpService.GenerateGUID(false);
		const npc = new NPC(this.player, id, templateModel, position);

		this.npcs.set(id, npc);
		return npc;
	}

	public get(id: string): NPC | undefined {
		return this.npcs.get(id); 
	}

	public getAll(): Map<string, NPC> {
		return this.npcs;
	}

	public remove(id: string) {
		const npc = this.npcs.get(id);
		if (!npc) return;

		npc.destroy();
		this.npcs.delete(id);
	}

	public forEach(fn: (npc: NPC) => void) {
		this.npcs.forEach(fn);
	}

	public destroyAll() {
		this.npcs.forEach((npc) => npc.destroy());
		this.npcs.clear();
	}

	public getSize() {
		return this.npcs.size()
	}
}