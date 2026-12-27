export interface RobloxScenePart {
  name: string;
  position: [number, number, number];
  size: [number, number, number];
  color: [number, number, number];
  rotation: [number, number, number];
}

export interface ParsedSceneOutput {
  output: string;
  parts: RobloxScenePart[];
  truncated: boolean;
}

const PART_MARKER = '__PLAYGROUND_ROBLOX_PART__';
const MAX_SCENE_PARTS = 256;

const ROBLOX_API = String.raw`
local function __vector3(x, y, z)
    return setmetatable({ X = x or 0, Y = y or 0, Z = z or 0 }, {
        __index = function(value, key)
            if key == "Magnitude" then
                return math.sqrt(value.X * value.X + value.Y * value.Y + value.Z * value.Z)
            end
            if key == "Unit" then
                local magnitude = math.sqrt(value.X * value.X + value.Y * value.Y + value.Z * value.Z)
                if magnitude == 0 then return __vector3(0, 0, 0) end
                return __vector3(value.X / magnitude, value.Y / magnitude, value.Z / magnitude)
            end
            if key == "Dot" then
                return function(a, b) return a.X * b.X + a.Y * b.Y + a.Z * b.Z end
            end
            if key == "Cross" then
                return function(a, b)
                    return __vector3(
                        a.Y * b.Z - a.Z * b.Y,
                        a.Z * b.X - a.X * b.Z,
                        a.X * b.Y - a.Y * b.X
                    )
                end
            end
            return nil
        end,
        __add = function(a, b) return __vector3(a.X + b.X, a.Y + b.Y, a.Z + b.Z) end,
        __sub = function(a, b) return __vector3(a.X - b.X, a.Y - b.Y, a.Z - b.Z) end,
        __mul = function(a, b)
            if type(a) == "number" then return __vector3(a * b.X, a * b.Y, a * b.Z) end
            if type(b) == "number" then return __vector3(a.X * b, a.Y * b, a.Z * b) end
            return __vector3(a.X * b.X, a.Y * b.Y, a.Z * b.Z)
        end,
        __div = function(a, b) return __vector3(a.X / b, a.Y / b, a.Z / b) end,
        __unm = function(a) return __vector3(-a.X, -a.Y, -a.Z) end,
        __tostring = function(a) return string.format("%g, %g, %g", a.X, a.Y, a.Z) end,
    })
end

Vector3 = {
    new = __vector3,
    zero = __vector3(0, 0, 0),
    one = __vector3(1, 1, 1),
}

local function __color3(r, g, b)
    return { R = r or 0, G = g or 0, B = b or 0 }
end

Color3 = {
    new = __color3,
    fromRGB = function(r, g, b) return __color3((r or 0) / 255, (g or 0) / 255, (b or 0) / 255) end,
}

local __cframeMetatable = {}
CFrame = {}
function CFrame.new(x, y, z)
    local position = type(x) == "table" and x or __vector3(x, y, z)
    return setmetatable({ Position = position, Orientation = __vector3(0, 0, 0) }, __cframeMetatable)
end
function CFrame.Angles(x, y, z)
    return setmetatable({ Position = __vector3(0, 0, 0), Orientation = __vector3(x, y, z) }, __cframeMetatable)
end
CFrame.fromEulerAnglesXYZ = CFrame.Angles

local __workspace = {
    Name = "Workspace",
    ClassName = "Workspace",
    _children = {},
}

local function __removeChild(parent, child)
    if not parent or not parent._children then return end
    for index, item in ipairs(parent._children) do
        if item == child then
            table.remove(parent._children, index)
            return
        end
    end
end

local function __getChildren(instance)
    local result = {}
    for index, child in ipairs(instance._children or {}) do result[index] = child end
    return result
end

local function __findFirstChild(instance, name)
    for _, child in ipairs(instance._children or {}) do
        if child.Name == name then return child end
    end
    return nil
end

local __instanceMethods = {
    GetChildren = __getChildren,
    FindFirstChild = __findFirstChild,
    Destroy = function(instance)
        for _, child in ipairs(__getChildren(instance)) do child:Destroy() end
        __removeChild(instance.Parent, instance)
        rawset(instance, "_parent", nil)
    end,
}
setmetatable(__workspace, { __index = __instanceMethods })

local __instanceMetatable = {
    __index = function(instance, key)
        if key == "Parent" then return rawget(instance, "_parent") end
        if key == "Orientation" or key == "Rotation" then
            local rotation = rawget(instance, "_rotation")
            return __vector3(math.deg(rotation.X), math.deg(rotation.Y), math.deg(rotation.Z))
        end
        if key == "CFrame" then
            local frame = CFrame.new(instance._properties.Position)
            frame.Orientation = rawget(instance, "_rotation")
            return frame
        end
        return __instanceMethods[key] or instance._properties[key]
    end,
    __newindex = function(instance, key, value)
        if key == "Parent" then
            __removeChild(rawget(instance, "_parent"), instance)
            rawset(instance, "_parent", value)
            if value and value._children then table.insert(value._children, instance) end
        elseif (key == "Orientation" or key == "Rotation") and type(value) == "table" then
            rawset(instance, "_rotation", __vector3(
                math.rad(value.X),
                math.rad(value.Y),
                math.rad(value.Z)
            ))
        elseif key == "CFrame" and type(value) == "table" then
            instance._properties.Position = value.Position or __vector3(0, 0, 0)
            rawset(instance, "_rotation", value.Orientation or __vector3(0, 0, 0))
        else
            instance._properties[key] = value
        end
    end,
}

Instance = {}
function Instance.new(className)
    if className ~= "Part" and className ~= "MeshPart" and className ~= "Model" and className ~= "Folder" then
        error("Unsupported Instance class: " .. tostring(className), 2)
    end
    local properties = {
        ClassName = className,
        Name = className,
        Size = __vector3(4, 1, 2),
        Position = __vector3(0, 0, 0),
        Color = __color3(0.64, 0.64, 0.64),
        Anchored = true,
        CanCollide = true,
    }
    return setmetatable({ _properties = properties, _children = {}, _rotation = __vector3(0, 0, 0) }, __instanceMetatable)
end

local function __getService(first, second)
    local name = second or first
    if name == "Workspace" then return __workspace end
    error("Unsupported service: " .. tostring(name), 2)
end

game = { Workspace = __workspace, GetService = __getService }
workspace = __workspace

local function __collectParts(instance, parts)
    for _, child in ipairs(instance._children or {}) do
        if child.ClassName == "Part" or child.ClassName == "MeshPart" then
            table.insert(parts, child)
        end
        __collectParts(child, parts)
    end
end

local function __encodeName(value)
    return (tostring(value):gsub(".", function(character)
        return string.format("%02x", string.byte(character))
    end))
end

local function __flushRobloxScene()
    local parts = {}
    __collectParts(__workspace, parts)
    for index = 1, math.min(#parts, 256) do
        local part = parts[index]
        local position, size, color, rotation = part.Position, part.Size, part.Color, rawget(part, "_rotation")
        print(string.format(
            "__PLAYGROUND_ROBLOX_PART__\t%s\t%.6f\t%.6f\t%.6f\t%.6f\t%.6f\t%.6f\t%.6f\t%.6f\t%.6f\t%.6f\t%.6f\t%.6f",
            __encodeName(part.Name),
            position.X, position.Y, position.Z,
            size.X, size.Y, size.Z,
            color.R, color.G, color.B,
            rotation.X, rotation.Y, rotation.Z
        ))
    end
end
`;

export function createRobloxRuntime(code: string): string {
  return `${ROBLOX_API}
local __ok, __error = pcall(function()
${code}
end)
__flushRobloxScene()
if not __ok then error(__error, 0) end
`;
}

function decodeName(encoded: string): string | null {
  if (!/^(?:[0-9a-f]{2})*$/i.test(encoded)) return null;
  try {
    return decodeURIComponent(encoded.replace(/../g, (byte) => `%${byte}`));
  } catch {
    return null;
  }
}

export function parseRobloxSceneOutput(output: string): ParsedSceneOutput {
  const parts: RobloxScenePart[] = [];
  const visibleLines: string[] = [];
  let truncated = false;

  for (const line of output.split('\n')) {
    if (!line.startsWith(`${PART_MARKER}\t`)) {
      visibleLines.push(line);
      continue;
    }

    const fields = line.split('\t');
    const name = decodeName(fields[1] ?? '');
    const values = fields.slice(2).map(Number);
    if (fields.length !== 14 || name === null || values.length !== 12 || values.some((value) => !Number.isFinite(value))) {
      visibleLines.push(line);
      continue;
    }

    if (parts.length === MAX_SCENE_PARTS) {
      truncated = true;
      continue;
    }

    parts.push({
      name,
      position: [values[0], values[1], values[2]],
      size: [values[3], values[4], values[5]],
      color: [values[6], values[7], values[8]],
      rotation: [values[9], values[10], values[11]],
    });
  }

  return { output: visibleLines.join('\n'), parts, truncated };
}

export function isRobloxScenePrint(values: Array<{ type: string; value?: unknown }>): boolean {
  return values.some((value) =>
    value.type === 'string' && typeof value.value === 'string' && value.value.startsWith(PART_MARKER)
  );
}
