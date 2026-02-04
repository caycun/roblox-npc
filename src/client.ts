import { ReplicatedStorage, Workspace } from "@rbxts/services";
import { NPCMessage } from "./shared";
import { PathfindingService } from "@rbxts/services";

type NPCVisualCallback = (id: string, visual: Instance) => void;

const onSpawnCallbacks = new Array<NPCVisualCallback>();
const onDestroyCallbacks = new Array<NPCVisualCallback>();

export function onNPCSpawn(cb: NPCVisualCallback) {
	onSpawnCallbacks.push(cb);
}

export function onNPCDestroy(cb: NPCVisualCallback) {
	onDestroyCallbacks.push(cb);
}


function moveWithPathfinding(humanoid: Humanoid, target: Vector3) {
	const root = humanoid.RootPart;
	if (!root) return;

	const path = PathfindingService.CreatePath({
		AgentRadius: 2,
		AgentHeight: 5,
		AgentCanJump: true,
		WaypointSpacing: 3,
	});

	path.ComputeAsync(root.Position, target);

	if (path.Status !== Enum.PathStatus.Success) {
		warn("Path failed");
		return;
	}

	const waypoints = path.GetWaypoints();

	task.spawn(() => {
		for (const wp of waypoints) {
			if (!humanoid.Parent) break;

			humanoid.MoveTo(wp.Position);
			humanoid.MoveToFinished.Wait();
		}
	});
}

export function setupNPCs() {
    const visuals = new Map<string, Instance>();
    const NPCManager = ReplicatedStorage.WaitForChild("NPCManager") as RemoteEvent;

    NPCManager.OnClientEvent.Connect((action: string, ...args: unknown[]) => {
        if(action === NPCMessage.Spawn) {

            const [template, startPos, id] = args as [Model | Part, Vector3, string];
                const visual = template.Clone();
				visual.Parent = Workspace
                visual.PivotTo(new CFrame(startPos));
                visuals.set(id, visual)

					for (const cb of onSpawnCallbacks) {
						cb(id, visual);
					}

        } else if(action === NPCMessage.MoveTo) {
            const [id, position]  = args as [string, Vector3]
            const visual = visuals.get(id)
            if(!visual) return print(`No visual found with the id: ${id}`)
            
            if(visual.IsA("Model")) {
                const humanoid = visual.WaitForChild("Humanoid") as Humanoid
                moveTo(humanoid, position)
            }

        } else if(action === NPCMessage.MoveWithPathfinding) {
            const [id, position]  = args as [string, Vector3]
            const visual = visuals.get(id)
            if(!visual) return print(`No visual found with the id: ${id}`)
            
            if(visual.IsA("Model")) {
                const humanoid = visual.WaitForChild("Humanoid") as Humanoid
				moveWithPathfinding(humanoid, position);
            }
        } else if(action === NPCMessage.Destroy) {
            const [id]  = args as [string]
            const visual = visuals.get(id)
            if(!visual) return print(`No visual found with the id: ${id}`)
        
            if(visual.IsA("Model")) {
				            for (const cb of onDestroyCallbacks) {
		cb(id, visual);
	}

                visual.Destroy()
				visuals.delete(id)
            }
        }
    })
}

function moveTo(
	humanoid: Humanoid,
	targetPoint: Vector3,
) {
	let targetReached = false;

	let connection: RBXScriptConnection | undefined;
	connection = humanoid.MoveToFinished.Connect((reached) => {
		targetReached = true;

		connection?.Disconnect();
		connection = undefined;

	});

	humanoid.MoveTo(targetPoint);

	task.spawn(() => {
		while (!targetReached) {
			if (!humanoid || !humanoid.Parent) {
				break;
			}

			if (humanoid.WalkToPoint !== targetPoint) {
				break;
			}

			humanoid.MoveTo(targetPoint);
			task.wait(6);
		}

		if (connection) {
			connection.Disconnect();
			connection = undefined;
		}
	});
}

