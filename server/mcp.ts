import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { Router } from 'express';
import { PRESET_TABLES } from '../src/data/presets.ts';
import { workspaceStore } from './store.ts';

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

interface JsonRpcResponse {
  jsonrpc: '2.0';
  id: string | number | null;
  result?: unknown;
  error?: {
    code: number;
    message: string;
    data?: unknown;
  };
}

interface McpToolDefinition {
  name: string;
  description: string;
  inputSchema: {
    type: 'object';
    properties: Record<string, unknown>;
    required?: string[];
  };
}

const SUPPORTED_PROTOCOL_VERSIONS = new Set([
  '2024-11-05',
  '2025-03-26',
  '2025-06-18',
]);

const MCP_TOOLS: McpToolDefinition[] = [
  {
    name: 'get_table_state',
    description:
      'Get the full current pinball table configuration including metadata, physics settings, all playfield elements, placed decals, and non-visual triggers. Logical playfield coordinates are width=520, height=860, main playfield x=18..468 (center 243), shooter lane x=468..502.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'list_presets',
    description:
      'List all built-in playable pinball table templates available to load.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'load_preset',
    description: 'Load one of the built-in pinball table presets onto the editor.',
    inputSchema: {
      type: 'object',
      properties: {
        presetId: {
          type: 'string',
          enum: PRESET_TABLES.map((p) => p.id),
          description: 'The preset template ID to load.',
        },
      },
      required: ['presetId'],
    },
  },
  {
    name: 'update_table_meta',
    description:
      'Update the table name, author, or playfield surface theme (slate, mahogany, steel, emerald).',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Table title.' },
        author: { type: 'string', description: 'Table creator name.' },
        theme: {
          type: 'string',
          enum: ['slate', 'mahogany', 'steel', 'emerald'],
          description: 'Playfield cabinet surface theme.',
        },
      },
    },
  },
  {
    name: 'update_physics',
    description:
      'Tune global physics settings for the pinball table simulation.',
    inputSchema: {
      type: 'object',
      properties: {
        gravity: {
          type: 'number',
          description: 'Table slope gravity in px/s^2 (420 to 1150, default 780).',
        },
        ballRadius: {
          type: 'number',
          description: 'Ball radius in px (8 to 14, default 11).',
        },
        flipperPower: {
          type: 'number',
          description: 'Flipper power multiplier (0.6 to 1.5, default 1.05).',
        },
        bumperElasticity: {
          type: 'number',
          description: 'Bumper bounce multiplier (0.6 to 1.5, default 1.05).',
        },
        friction: {
          type: 'number',
          description: 'Air/surface drag per substep (0.99 to 0.9999).',
        },
        plungerStrength: {
          type: 'number',
          description: 'Plunger spring launch speed in px/s (700 to 1550).',
        },
      },
    },
  },
  {
    name: 'add_element',
    description:
      'Add a pinball component onto the playfield. Supports bumper, slingshot, flipper, wall, post, spinner, target, rollover, saucer, and booster.',
    inputSchema: {
      type: 'object',
      properties: {
        type: {
          type: 'string',
          enum: [
            'bumper',
            'slingshot',
            'flipper',
            'wall',
            'post',
            'spinner',
            'target',
            'rollover',
            'saucer',
            'booster',
          ],
          description: 'Component type to add.',
        },
        x: { type: 'number', description: 'Center/pivot X coordinate (24..464).' },
        y: { type: 'number', description: 'Center/pivot Y coordinate (40..830).' },
        color: { type: 'string', description: 'Hex accent color, e.g. #F59E0B.' },
        opacity: { type: 'number', description: 'Component opacity (0 to 1; 0 hides component visually while keeping physics active).' },
        label: { type: 'string', description: 'Optional component label.' },
        customSoundId: { type: 'string', description: 'Optional ID of a sound from list_sound_library to trigger on hit.' },
        triggerId: { type: 'string', description: 'Optional TriggerComponent ID (from list_triggers) to execute when this component is activated/hit.' },
        radius: { type: 'number', description: 'Radius for bumper, post, rollover, or saucer.' },
        kickForce: { type: 'number', description: 'Kick speed for bumper or slingshot (200..1000).' },
        points: { type: 'number', description: 'Score points awarded on hit.' },
        x1: { type: 'number', description: 'Start/vertex 1 X for wall or slingshot.' },
        y1: { type: 'number', description: 'Start/vertex 1 Y for wall or slingshot.' },
        x2: { type: 'number', description: 'End/vertex 2 X for wall or slingshot.' },
        y2: { type: 'number', description: 'End/vertex 2 Y for wall or slingshot.' },
        controlPoints: {
          type: 'array',
          description: 'Optional spline bend points between (x1,y1) and (x2,y2) for curved walls (max 16).',
          items: {
            type: 'object',
            properties: {
              x: { type: 'number' },
              y: { type: 'number' },
            },
            required: ['x', 'y'],
          },
        },
        x3: { type: 'number', description: 'Vertex 3 X for slingshot triangle.' },
        y3: { type: 'number', description: 'Vertex 3 Y for slingshot triangle.' },
        thickness: { type: 'number', description: 'Wall thickness (3..22).' },
        restitution: { type: 'number', description: 'Bounce elasticity for wall or post (0.1..1.3).' },
        oneWay: { type: 'boolean', description: 'Enable one-way gate behavior on a wall.' },
        oneWaySide: {
          type: 'string',
          enum: ['left', 'right'],
          description: 'Which normal side of a one-way gate blocks balls (left or right).',
        },
        side: {
          type: 'string',
          enum: ['left', 'right'],
          description: 'Flipper side (left or right).',
        },
        length: { type: 'number', description: 'Flipper bat length (36..110).' },
        restAngle: { type: 'number', description: 'Flipper resting angle in degrees.' },
        activeAngle: { type: 'number', description: 'Flipper active angle in degrees.' },
        strength: { type: 'number', description: 'Flipper swing strength multiplier (0.5..1.8).' },
        width: { type: 'number', description: 'Width for spinner, target, or booster.' },
        height: { type: 'number', description: 'Height for booster pad.' },
        angle: { type: 'number', description: 'Rotation/thrust angle in degrees (-180..180).' },
        dropTarget: { type: 'boolean', description: 'Whether target retracts on hit.' },
        letter: { type: 'string', description: '1-2 character symbol on rollover switch.' },
        shape: {
          type: 'string',
          enum: ['circle', 'square', 'triangle', 'diamond'],
          description: 'Rollover switch shape.',
        },
        startColor: {
          type: 'string',
          description: 'Rollover start fill color when unlit ("none", hex color like "#0F172A", or "default"/empty for slate).',
        },
        borderColor: {
          type: 'string',
          description: 'Rollover outline border color ("none", hex color like "#FFFFFF", or "auto" for default).',
        },
        revertTimeout: {
          type: 'number',
          description: 'Seconds before rollover reverts to start state (default 5, 0 = stay lit).',
        },
        toggleOnDetect: {
          type: 'boolean',
          description: 'Toggle between start and finish state on each ball detection.',
        },
        group: { type: 'string', description: 'Optional rollover group name (lighting all in group resets and triggers groupTriggerId).' },
        groupTriggerId: { type: 'string', description: 'Optional TriggerComponent ID fired when all rollovers in the same group are lit.' },
        ejectAngle: { type: 'number', description: 'Saucer eject angle in degrees (-180..180).' },
        ejectSpeed: { type: 'number', description: 'Saucer eject speed in px/s (200..1000).' },
        force: { type: 'number', description: 'Booster thrust acceleration in px/s^2 (400..3600).' },
        rearmDelay: { type: 'number', description: 'Seconds before a drop target re-arms (0.5..60).' },
        spinSpeed: { type: 'number', description: 'Saucer rotation speed in degrees per second (-720..720).' },
      },
      required: ['type'],
    },
  },
  {
    name: 'update_element',
    description: 'Modify properties of an existing pinball element by its ID.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Target element ID.' },
        x: { type: 'number', description: 'Center/pivot X coordinate.' },
        y: { type: 'number', description: 'Center/pivot Y coordinate.' },
        color: { type: 'string', description: 'Hex color string.' },
        opacity: { type: 'number', description: 'Component opacity (0 to 1; 0 hides component visually while keeping physics active).' },
        label: { type: 'string', description: 'Optional label.' },
        customSoundId: { type: 'string', description: 'Optional sound ID from list_sound_library (or empty string to reset to default).' },
        triggerId: { type: 'string', description: 'Optional TriggerComponent ID to execute on hit (or empty string to clear).' },
        radius: { type: 'number', description: 'Radius for bumper/post/rollover/saucer.' },
        kickForce: { type: 'number', description: 'Kick force for bumper/slingshot.' },
        points: { type: 'number', description: 'Score points.' },
        x1: { type: 'number', description: 'Vertex/endpoint 1 X.' },
        y1: { type: 'number', description: 'Vertex/endpoint 1 Y.' },
        x2: { type: 'number', description: 'Vertex/endpoint 2 X.' },
        y2: { type: 'number', description: 'Vertex/endpoint 2 Y.' },
        controlPoints: {
          type: 'array',
          description: 'Optional spline bend points between (x1,y1) and (x2,y2) for curved walls (pass [] to straighten).',
          items: {
            type: 'object',
            properties: {
              x: { type: 'number' },
              y: { type: 'number' },
            },
            required: ['x', 'y'],
          },
        },
        x3: { type: 'number', description: 'Vertex 3 X (slingshot).' },
        y3: { type: 'number', description: 'Vertex 3 Y (slingshot).' },
        thickness: { type: 'number', description: 'Wall thickness.' },
        restitution: { type: 'number', description: 'Bounce restitution.' },
        oneWay: { type: 'boolean', description: 'One-way gate mode (wall).' },
        oneWaySide: {
          type: 'string',
          enum: ['left', 'right'],
          description: 'Blocked normal side for one-way gate (left or right).',
        },
        side: { type: 'string', enum: ['left', 'right'], description: 'Flipper side.' },
        length: { type: 'number', description: 'Flipper length.' },
        restAngle: { type: 'number', description: 'Flipper rest angle.' },
        activeAngle: { type: 'number', description: 'Flipper active angle.' },
        strength: { type: 'number', description: 'Flipper strength.' },
        width: { type: 'number', description: 'Width (spinner/target/booster).' },
        height: { type: 'number', description: 'Height (booster).' },
        angle: { type: 'number', description: 'Angle in degrees.' },
        dropTarget: { type: 'boolean', description: 'Drop target mode.' },
        letter: { type: 'string', description: 'Rollover symbol.' },
        shape: {
          type: 'string',
          enum: ['circle', 'square', 'triangle', 'diamond'],
          description: 'Rollover switch shape.',
        },
        startColor: {
          type: 'string',
          description: 'Rollover start fill color when unlit ("none", hex color like "#0F172A", or "default"/empty for slate).',
        },
        borderColor: {
          type: 'string',
          description: 'Rollover outline border color ("none", hex color like "#FFFFFF", or "auto"/empty string for default).',
        },
        revertTimeout: {
          type: 'number',
          description: 'Seconds before rollover reverts to start state (default 5, 0 = stay lit).',
        },
        toggleOnDetect: {
          type: 'boolean',
          description: 'Toggle between start and finish state on each ball detection.',
        },
        group: { type: 'string', description: 'Rollover group name (empty string to clear).' },
        groupTriggerId: { type: 'string', description: 'Trigger ID fired on rollover group completion (empty string to clear).' },
        ejectAngle: { type: 'number', description: 'Saucer eject angle.' },
        ejectSpeed: { type: 'number', description: 'Saucer eject speed.' },
        force: { type: 'number', description: 'Booster thrust force.' },
        rearmDelay: { type: 'number', description: 'Seconds before a drop target re-arms.' },
        spinSpeed: { type: 'number', description: 'Saucer rotation speed in degrees per second.' },
      },
      required: ['id'],
    },
  },
  {
    name: 'delete_element',
    description: 'Delete a playfield component by ID.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Element ID to remove.' },
      },
      required: ['id'],
    },
  },
  {
    name: 'duplicate_element',
    description: 'Duplicate an existing playfield component with an optional coordinate offset.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Element ID to copy.' },
        dx: { type: 'number', description: 'Horizontal offset in px (default 16).' },
        dy: { type: 'number', description: 'Vertical offset in px (default 16).' },
      },
      required: ['id'],
    },
  },
  {
    name: 'mirror_element',
    description:
      'Create a horizontally mirrored copy of an element across the playfield center axis (x=243).',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Element ID to mirror.' },
      },
      required: ['id'],
    },
  },
  {
    name: 'clear_playfield',
    description:
      'Clear upper playfield elements while keeping the bottom main flippers and drain rails intact.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'list_decal_themes',
    description:
      'List all 5 starter decal themes (25 decals total), any uploaded decals in the library, and all supported decal mask shapes including the table cutout mask.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'add_decal',
    description:
      'Add a playfield decal from the starter/uploaded library, custom SVG markup, or image URL/data URI. Supports full-table floor sizing (up to 600x920 or fitAsFloor=true for 520x860) and shape masks including table cutout and inverted window cutouts.',
    inputSchema: {
      type: 'object',
      properties: {
        libraryItemId: {
          type: 'string',
          description: 'Starter or uploaded library decal ID (from list_decal_themes).',
        },
        svg: {
          type: 'string',
          description: 'Custom <svg>...</svg> markup to render as a playfield decal.',
        },
        src: {
          type: 'string',
          description: 'HTTPS image URL or data:image/* URI.',
        },
        name: { type: 'string', description: 'Display name for the decal.' },
        x: { type: 'number', description: 'Center X (0..520, table center is 260).' },
        y: { type: 'number', description: 'Center Y (0..860, table center is 430).' },
        width: { type: 'number', description: 'Width in px (28..600, full table is 520).' },
        height: { type: 'number', description: 'Height in px (28..920, full table is 860).' },
        rotation: { type: 'number', description: 'Rotation in degrees (-180..180).' },
        opacity: { type: 'number', description: 'Opacity (0.1..1.0).' },
        tintColor: { type: 'string', description: 'Optional hex color tint/recolor overlay for the decal.' },
        tintMode: { type: 'string', enum: ['tint', 'solid'], description: 'Decal color mode: "tint" blends with artwork or "solid" fills silhouette.' },
        maskShape: {
          type: 'string',
          enum: [
            'none',
            'rounded',
            'circle',
            'diamond',
            'triangle',
            'hexagon',
            'star',
            'capsule',
            'table',
          ],
          description: 'Component or table silhouette mask shape.',
        },
        maskInverted: {
          type: 'boolean',
          description: 'When true, cuts the mask shape out as a transparent window.',
        },
        layer: {
          type: 'string',
          enum: ['under', 'over'],
          description: 'Render layer relative to components: "under" (floor art below parts) or "over" (overlay above parts).',
        },
        locked: {
          type: 'boolean',
          description: 'When true, locks decal on canvas so clicks pass through to components.',
        },
        fitAsFloor: {
          type: 'boolean',
          description:
            'When true, stretches decal to full table floor (x=260, y=430, width=520, height=860, rotation=0) and applies table cutout mask if none is set.',
        },
      },
    },
  },
  {
    name: 'update_decal',
    description:
      'Update position, full-table floor dimensions, rotation, opacity, mask shape, or cutout inversion on an existing placed decal.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Placed decal ID.' },
        name: { type: 'string', description: 'Display label.' },
        x: { type: 'number', description: 'Center X (0..520).' },
        y: { type: 'number', description: 'Center Y (0..860).' },
        width: { type: 'number', description: 'Width in px (28..600).' },
        height: { type: 'number', description: 'Height in px (28..920).' },
        rotation: { type: 'number', description: 'Rotation in degrees (-180..180).' },
        opacity: { type: 'number', description: 'Opacity (0.1..1.0).' },
        tintColor: { type: 'string', description: 'Optional hex color tint/recolor overlay (or empty/"original" to reset).' },
        tintMode: { type: 'string', enum: ['tint', 'solid'], description: 'Decal color mode: "tint" or "solid".' },
        maskShape: {
          type: 'string',
          enum: [
            'none',
            'rounded',
            'circle',
            'diamond',
            'triangle',
            'hexagon',
            'star',
            'capsule',
            'table',
          ],
          description: 'Mask shape.',
        },
        maskInverted: {
          type: 'boolean',
          description: 'Invert mask to punch a cutout window.',
        },
        layer: {
          type: 'string',
          enum: ['under', 'over'],
          description: 'Render layer relative to components: "under" (below parts) or "over" (above parts).',
        },
        locked: {
          type: 'boolean',
          description: 'When true, locks decal on canvas so clicks pass through to components.',
        },
        fitAsFloor: {
          type: 'boolean',
          description: 'Snap decal to full table floor (520x860 at 260,430).',
        },
      },
      required: ['id'],
    },
  },
  {
    name: 'reorder_decal',
    description: 'Change layer order of a placed decal (up, down, top, bottom).',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Decal ID.' },
        direction: {
          type: 'string',
          enum: ['up', 'down', 'top', 'bottom'],
          description: 'Layer move direction.',
        },
      },
      required: ['id', 'direction'],
    },
  },
  {
    name: 'duplicate_decal',
    description: 'Duplicate an existing placed decal.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Decal ID to duplicate.' },
      },
      required: ['id'],
    },
  },
  {
    name: 'delete_decal',
    description: 'Remove a placed decal from the table.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Decal ID to remove.' },
      },
      required: ['id'],
    },
  },
  {
    name: 'undo_table_edit',
    description: 'Undo the most recent table edit in the history stack.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'redo_table_edit',
    description: 'Redo a previously undone table edit.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'save_table_copy',
    description: 'Save a copy of the current table to the saved tables workspace list.',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Optional name for the saved table.' },
      },
    },
  },
  {
    name: 'list_saved_tables',
    description: 'List custom tables saved in the workspace.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'load_saved_table',
    description: 'Load a previously saved custom table by ID.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Saved table ID.' },
      },
      required: ['id'],
    },
  },
  {
    name: 'delete_saved_table',
    description: 'Delete a saved custom table by ID.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Saved table ID.' },
      },
      required: ['id'],
    },
  },
  {
    name: 'import_table_json',
    description: 'Replace the current table by importing a complete TableConfig JSON object.',
    inputSchema: {
      type: 'object',
      properties: {
        table: {
          type: 'object',
          description: 'Complete TableConfig object with name, physics, elements, and decals.',
        },
      },
      required: ['table'],
    },
  },
  {
    name: 'list_sound_library',
    description: 'List all custom uploaded sound items in the sound library.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'add_sound',
    description: 'Add a custom audio file (WAV/MP3/OGG/M4A as data URI) to the sound library.',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Sound display name.' },
        src: { type: 'string', description: 'Data URI or HTTPS URL of the audio file.' },
      },
      required: ['name', 'src'],
    },
  },
  {
    name: 'delete_sound',
    description: 'Delete a custom sound item from the sound library by ID.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Sound item ID.' },
      },
      required: ['id'],
    },
  },
  {
    name: 'list_triggers',
    description:
      'List all non-visual Trigger components on the table and their configured actions (add_ball, add_extra_balls, play_sound, flash_message).',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'add_trigger',
    description:
      'Create a non-visual named Trigger component that components or rollover groups can call. Supports actions: add_ball (at x,y), add_extra_balls (increase available balls), play_sound (custom or preset), flash_message (fading playfield popup text).',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Trigger name (e.g. "Multiball Start").' },
        actions: {
          type: 'array',
          description: 'List of actions to execute when triggered.',
          items: {
            type: 'object',
            properties: {
              type: {
                type: 'string',
                enum: ['add_ball', 'add_extra_balls', 'play_sound', 'flash_message', 'set_multiplier'],
              },
              x: { type: 'number', description: 'Ball spawn or message X (add_ball / flash_message).' },
              y: { type: 'number', description: 'Ball spawn or message Y (add_ball / flash_message).' },
              vx: { type: 'number', description: 'Initial X velocity (add_ball).' },
              vy: { type: 'number', description: 'Initial Y velocity (add_ball).' },
              amount: { type: 'number', description: 'Extra balls to add to maxBalls (add_extra_balls).' },
              soundId: { type: 'string', description: 'Custom sound ID from list_sound_library (play_sound).' },
              builtinSound: {
                type: 'string',
                enum: ['chime', 'multiball', 'saucer', 'bumper', 'target'],
                description: 'Built-in sound preset fallback (play_sound).',
              },
              text: { type: 'string', description: 'Message text (flash_message).' },
              color: { type: 'string', description: 'Hex text color (flash_message).' },
              duration: { type: 'number', description: 'Fade duration in seconds 0.4..5 (flash_message / set_multiplier).' },
              multiplierValue: { type: 'number', description: 'Score multiplier value (set_multiplier).' },
            },
            required: ['type'],
          },
        },
      },
    },
  },
  {
    name: 'update_trigger',
    description: 'Update the name or actions of an existing Trigger component by ID.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Trigger ID.' },
        name: { type: 'string', description: 'Updated trigger name.' },
        actions: {
          type: 'array',
          description: 'Replacement list of TriggerAction objects.',
          items: { type: 'object' },
        },
      },
      required: ['id'],
    },
  },
  {
    name: 'delete_trigger',
    description: 'Delete a Trigger component by ID and unlink any component/group references.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Trigger ID.' },
      },
      required: ['id'],
    },
  },
];

function executeTool(name: string, args: Record<string, unknown>): unknown {
  switch (name) {
    case 'get_table_state': {
      const snap = workspaceStore.getSnapshot();
      return {
        version: snap.version,
        canUndo: snap.canUndo,
        canRedo: snap.canRedo,
        table: snap.table,
      };
    }
    case 'list_presets':
      return { presets: workspaceStore.listPresets() };
    case 'load_preset':
      return { table: workspaceStore.loadPreset(String(args.presetId ?? '')) };
    case 'update_table_meta':
      return {
        table: workspaceStore.updateTableMeta({
          name: typeof args.name === 'string' ? args.name : undefined,
          author: typeof args.author === 'string' ? args.author : undefined,
          theme: typeof args.theme === 'string' ? args.theme : undefined,
        }),
      };
    case 'update_physics':
      return { physics: workspaceStore.updatePhysics(args) };
    case 'add_element':
      return { element: workspaceStore.addElement(args) };
    case 'update_element':
      return {
        element: workspaceStore.updateElement(String(args.id ?? ''), args),
      };
    case 'delete_element':
      return { deleted: workspaceStore.deleteElement(String(args.id ?? '')) };
    case 'duplicate_element':
      return {
        element: workspaceStore.duplicateElement(
          String(args.id ?? ''),
          typeof args.dx === 'number' ? args.dx : 16,
          typeof args.dy === 'number' ? args.dy : 16
        ),
      };
    case 'mirror_element':
      return { element: workspaceStore.mirrorElement(String(args.id ?? '')) };
    case 'clear_playfield':
      return { table: workspaceStore.clearPlayfield() };
    case 'list_decal_themes':
      return workspaceStore.listDecalThemes();
    case 'add_decal':
      return { decal: workspaceStore.addDecal(args) };
    case 'update_decal':
      return {
        decal: workspaceStore.updateDecal(String(args.id ?? ''), args),
      };
    case 'reorder_decal': {
      const dir = String(args.direction ?? 'up');
      if (dir !== 'up' && dir !== 'down' && dir !== 'top' && dir !== 'bottom') {
        throw new Error('direction must be one of: up, down, top, bottom');
      }
      return {
        decals: workspaceStore.reorderDecal(String(args.id ?? ''), dir),
      };
    }
    case 'duplicate_decal':
      return { decal: workspaceStore.duplicateDecal(String(args.id ?? '')) };
    case 'delete_decal':
      return { deleted: workspaceStore.deleteDecal(String(args.id ?? '')) };
    case 'undo_table_edit':
      return workspaceStore.undo();
    case 'redo_table_edit':
      return workspaceStore.redo();
    case 'save_table_copy':
      return {
        savedTable: workspaceStore.saveTableCopy(
          typeof args.name === 'string' ? args.name : undefined
        ),
      };
    case 'list_saved_tables':
      return { savedTables: workspaceStore.listSavedTables() };
    case 'load_saved_table':
      return { table: workspaceStore.loadSavedTable(String(args.id ?? '')) };
    case 'delete_saved_table':
      return {
        deleted: workspaceStore.deleteSavedTable(String(args.id ?? '')),
      };
    case 'import_table_json':
      return { table: workspaceStore.importTableJson(args.table) };
    case 'list_sound_library':
      return { sounds: workspaceStore.listSoundLibrary() };
    case 'add_sound':
      return {
        sound: workspaceStore.addSound(
          String(args.name ?? ''),
          String(args.src ?? '')
        ),
      };
    case 'delete_sound':
      return {
        success: workspaceStore.deleteSound(String(args.id ?? '')),
      };
    case 'list_triggers':
      return { triggers: workspaceStore.listTriggers() };
    case 'add_trigger':
      return { trigger: workspaceStore.addTrigger(args) };
    case 'update_trigger':
      return {
        trigger: workspaceStore.updateTrigger(String(args.id ?? ''), args),
      };
    case 'delete_trigger':
      return {
        deleted: workspaceStore.deleteTrigger(String(args.id ?? '')),
      };
    default:
      throw new Error(`Unknown MCP tool "${name}"`);
  }
}

function handleJsonRpcMessage(req: JsonRpcRequest): JsonRpcResponse | null {
  const id = req.id !== undefined ? req.id : null;
  const isNotification = req.id === undefined;

  if (req.jsonrpc !== '2.0' || typeof req.method !== 'string') {
    if (isNotification) return null;
    return {
      jsonrpc: '2.0',
      id,
      error: { code: -32600, message: 'Invalid JSON-RPC 2.0 request' },
    };
  }

  const method = req.method;
  const params =
    req.params && typeof req.params === 'object' ? req.params : {};

  if (method.startsWith('notifications/') && isNotification) {
    return null;
  }

  try {
    switch (method) {
      case 'initialize': {
        const requestedVersion =
          typeof params.protocolVersion === 'string' &&
          SUPPORTED_PROTOCOL_VERSIONS.has(params.protocolVersion)
            ? params.protocolVersion
            : '2025-03-26';
        return {
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion: requestedVersion,
            capabilities: {
              tools: { listChanged: true },
              resources: { subscribe: false, listChanged: true },
              prompts: { listChanged: false },
            },
            serverInfo: {
              name: 'pinball-foundry-mcp',
              version: '1.0.0',
            },
            instructions:
              'Pinball Foundry MCP server. Use get_table_state first to inspect coordinates (520x860 playfield, main area x=18..468, center x=243). Full-table floor decals fit at x=260, y=430, width=520, height=860 with maskShape="table".',
          },
        };
      }
      case 'ping':
        return { jsonrpc: '2.0', id, result: {} };
      case 'tools/list':
        return { jsonrpc: '2.0', id, result: { tools: MCP_TOOLS } };
      case 'tools/call': {
        const toolName = String(params.name ?? '');
        const toolArgs =
          params.arguments && typeof params.arguments === 'object'
            ? (params.arguments as Record<string, unknown>)
            : {};
        try {
          const output = executeTool(toolName, toolArgs);
          return {
            jsonrpc: '2.0',
            id,
            result: {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify(output, null, 2),
                },
              ],
              isError: false,
            },
          };
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Tool error';
          return {
            jsonrpc: '2.0',
            id,
            result: {
              content: [{ type: 'text', text: message }],
              isError: true,
            },
          };
        }
      }
      case 'resources/list':
        return {
          jsonrpc: '2.0',
          id,
          result: {
            resources: [
              {
                uri: 'pinball://table/current',
                name: 'Current Pinball Table',
                description:
                  'Live JSON configuration of the active Pinball Foundry table.',
                mimeType: 'application/json',
              },
              {
                uri: 'pinball://presets',
                name: 'Built-in Table Presets',
                description: 'Summary of built-in playable templates.',
                mimeType: 'application/json',
              },
              {
                uri: 'pinball://decals/library',
                name: 'Decal Themes & Mask Shapes',
                description:
                  'All 5 starter decal themes (25 decals), uploaded decals, and mask shapes.',
                mimeType: 'application/json',
              },
            ],
          },
        };
      case 'resources/read': {
        const uri = String(params.uri ?? '');
        let data: unknown;
        if (uri === 'pinball://table/current') {
          data = workspaceStore.getSnapshot().table;
        } else if (uri === 'pinball://presets') {
          data = workspaceStore.listPresets();
        } else if (uri === 'pinball://decals/library') {
          data = workspaceStore.listDecalThemes();
        } else {
          return {
            jsonrpc: '2.0',
            id,
            error: { code: -32602, message: `Unknown resource URI "${uri}"` },
          };
        }
        return {
          jsonrpc: '2.0',
          id,
          result: {
            contents: [
              {
                uri,
                mimeType: 'application/json',
                text: JSON.stringify(data, null, 2),
              },
            ],
          },
        };
      }
      case 'prompts/list':
        return {
          jsonrpc: '2.0',
          id,
          result: {
            prompts: [
              {
                name: 'design_pinball_table',
                description:
                  'Guide an agent to build a balanced, playable pinball table layout.',
                arguments: [
                  {
                    name: 'theme',
                    description: 'Visual theme or concept for the table.',
                    required: false,
                  },
                ],
              },
              {
                name: 'apply_floor_decal_and_cutout',
                description:
                  'Design and place a full-table 520x860 floor SVG decal using the table cutout mask.',
                arguments: [
                  {
                    name: 'style',
                    description: 'Visual motif for the floor artwork.',
                    required: false,
                  },
                ],
              },
            ],
          },
        };
      case 'prompts/get': {
        const promptName = String(params.name ?? '');
        const promptArgs =
          params.arguments && typeof params.arguments === 'object'
            ? (params.arguments as Record<string, unknown>)
            : {};
        if (promptName === 'design_pinball_table') {
          const theme =
            typeof promptArgs.theme === 'string' ? promptArgs.theme : 'arcade';
          return {
            jsonrpc: '2.0',
            id,
            result: {
              description: 'Balanced pinball table layout guide',
              messages: [
                {
                  role: 'user',
                  content: {
                    type: 'text',
                    text: `Inspect the current table with get_table_state, then build a ${theme} pinball table on the 520x860 playfield (main playfield x=18..468, center x=243). Keep bottom flippers around y=768, add upper pop bumpers (y=180..320), slingshots, drop targets, and use mirror_element for clean symmetry.`,
                  },
                },
              ],
            },
          };
        }
        if (promptName === 'apply_floor_decal_and_cutout') {
          const style =
            typeof promptArgs.style === 'string'
              ? promptArgs.style
              : 'retro neon';
          return {
            jsonrpc: '2.0',
            id,
            result: {
              description: 'Full-table floor decal & cutout guide',
              messages: [
                {
                  role: 'user',
                  content: {
                    type: 'text',
                    text: `Create a 520x860 ${style} SVG playfield floor artwork and place it with add_decal using fitAsFloor=true and maskShape="table". You can also add a second decal with maskInverted=true to cut a clean window out of the floor.`,
                  },
                },
              ],
            },
          };
        }
        return {
          jsonrpc: '2.0',
          id,
          error: { code: -32602, message: `Unknown prompt "${promptName}"` },
        };
      }
      default:
        return {
          jsonrpc: '2.0',
          id,
          error: { code: -32601, message: `Method not found: ${method}` },
        };
    }
  } catch (err) {
    return {
      jsonrpc: '2.0',
      id,
      error: {
        code: -32603,
        message: err instanceof Error ? err.message : 'Internal MCP error',
      },
    };
  }
}

function constantTimeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function checkMcpAuth(req: Request, res: Response, next: NextFunction): void {
  const configuredKey = (process.env.MCP_API_KEY || '').trim();
  if (!configuredKey) {
    next();
    return;
  }
  const authHeader = req.header('authorization') || '';
  const bearerToken = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : '';
  const apiKeyHeader = (req.header('x-api-key') || '').trim();
  const provided = bearerToken || apiKeyHeader;

  if (!provided || !constantTimeEquals(provided, configuredKey)) {
    res.status(401).json({
      jsonrpc: '2.0',
      id: null,
      error: { code: -32001, message: 'Unauthorized: valid MCP_API_KEY required' },
    });
    return;
  }
  next();
}

function setMcpHeaders(req: Request, res: Response): void {
  const hasKey = Boolean((process.env.MCP_API_KEY || '').trim());
  if (!hasKey) {
    res.setHeader('Access-Control-Allow-Origin', '*');
  } else {
    const origin = req.header('origin');
    const host = req.header('x-forwarded-host') || req.header('host');
    if (origin && host) {
      try {
        if (new URL(origin).host === host) {
          res.setHeader('Access-Control-Allow-Origin', origin);
        }
      } catch {
        // ignore invalid origin
      }
    }
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, Accept, Authorization, X-API-Key, Mcp-Session-Id, Mcp-Protocol-Version'
  );
  res.setHeader(
    'Access-Control-Expose-Headers',
    'Mcp-Session-Id, Mcp-Protocol-Version'
  );
}

export function createMcpRouter(): Router {
  const router = Router();
  const streamableSessions = new Set<string>();
  const legacySseSessions = new Map<string, Response>();

  router.use((req, res, next) => {
    setMcpHeaders(req, res);
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Convenience metadata / discovery endpoint (also handles Streamable HTTP GET SSE)
  router.get('/mcp', checkMcpAuth, (req, res) => {
    const accept = (req.header('accept') || '').toLowerCase();
    if (accept.includes('text/event-stream')) {
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders();
      const pingTimer = setInterval(() => {
        res.write(': keepalive\n\n');
      }, 20_000);
      req.on('close', () => {
        clearInterval(pingTimer);
      });
      return;
    }

    const proto =
      (req.header('x-forwarded-proto') || req.protocol || 'http').split(',')[0].trim();
    const host = req.get('host') || 'localhost:3000';
    const mcpUrl = `${proto}://${host}/api/mcp`;
    const geminiSdkSnippet = [
      "import { GoogleGenAI, mcpToTool } from '@google/genai';",
      "import { Client } from '@modelcontextprotocol/sdk/client/index.js';",
      "import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';",
      '',
      "const client = new Client({ name: 'gemini-pinball', version: '1.0.0' });",
      `await client.connect(new StreamableHTTPClientTransport(new URL('${mcpUrl}')));`,
      '',
      'const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });',
      'const response = await ai.models.generateContent({',
      "  model: 'gemini-2.5-flash',",
      "  contents: 'Inspect the table and add 3 symmetric pop bumpers with a cosmic floor decal.',",
      '  config: { tools: [mcpToTool(client)] },',
      '});',
    ].join('\n');

    res.json({
      name: 'pinball-foundry-mcp',
      version: '1.0.0',
      transports: {
        streamableHttp: '/api/mcp',
        legacySse: '/api/mcp/sse',
        legacyMessages: '/api/mcp/messages',
      },
      protocolVersions: Array.from(SUPPORTED_PROTOCOL_VERSIONS),
      authRequired: Boolean((process.env.MCP_API_KEY || '').trim()),
      toolCount: MCP_TOOLS.length,
      tools: MCP_TOOLS.map((t) => ({
        name: t.name,
        description: t.description,
      })),
      geminiSdkSnippet,
    });
  });

  // Streamable HTTP POST endpoint (Claude Code, Claude Desktop, Gemini CLI, @google/genai mcpToTool)
  router.post('/mcp', checkMcpAuth, (req, res) => {
    const body = req.body;
    const incomingSessionId = req.header('mcp-session-id');

    const processOne = (msg: JsonRpcRequest): JsonRpcResponse | null => {
      if (msg.method === 'initialize') {
        const sid = incomingSessionId || crypto.randomUUID();
        streamableSessions.add(sid);
        res.setHeader('Mcp-Session-Id', sid);
      } else if (incomingSessionId && streamableSessions.has(incomingSessionId)) {
        res.setHeader('Mcp-Session-Id', incomingSessionId);
      }
      return handleJsonRpcMessage(msg);
    };

    const accept = (req.header('accept') || '').toLowerCase();
    const wantsOnlySse =
      accept.includes('text/event-stream') && !accept.includes('application/json');

    if (Array.isArray(body)) {
      const responses = body
        .map((item) => processOne(item as JsonRpcRequest))
        .filter((r): r is JsonRpcResponse => r !== null);
      if (responses.length === 0) {
        res.status(202).end();
        return;
      }
      if (wantsOnlySse) {
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.write(`event: message\ndata: ${JSON.stringify(responses)}\n\n`);
        res.end();
        return;
      }
      res.json(responses);
      return;
    }

    if (!body || typeof body !== 'object') {
      res.status(400).json({
        jsonrpc: '2.0',
        id: null,
        error: { code: -32700, message: 'Expected JSON-RPC 2.0 object or array' },
      });
      return;
    }

    const response = processOne(body as JsonRpcRequest);
    if (!response) {
      res.status(202).end();
      return;
    }

    if (wantsOnlySse) {
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.write(`event: message\ndata: ${JSON.stringify(response)}\n\n`);
      res.end();
      return;
    }

    res.json(response);
  });

  router.delete('/mcp', checkMcpAuth, (req, res) => {
    const sid = req.header('mcp-session-id');
    if (sid) streamableSessions.delete(sid);
    res.status(204).end();
  });

  // Legacy HTTP + SSE transport for older MCP clients
  router.get('/mcp/sse', checkMcpAuth, (req, res) => {
    const sessionId = crypto.randomUUID();
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    legacySseSessions.set(sessionId, res);
    res.write(`event: endpoint\ndata: /api/mcp/messages?sessionId=${sessionId}\n\n`);

    const keepalive = setInterval(() => {
      res.write(': keepalive\n\n');
    }, 20_000);

    req.on('close', () => {
      clearInterval(keepalive);
      legacySseSessions.delete(sessionId);
    });
  });

  router.post('/mcp/messages', checkMcpAuth, (req, res) => {
    const sessionId = String(req.query.sessionId || '');
    const sseRes = legacySseSessions.get(sessionId);
    if (!sseRes) {
      res.status(404).json({
        jsonrpc: '2.0',
        id: null,
        error: { code: -32000, message: 'SSE session not found or expired' },
      });
      return;
    }

    const msg = req.body as JsonRpcRequest;
    const response = handleJsonRpcMessage(msg);
    if (response) {
      sseRes.write(`event: message\ndata: ${JSON.stringify(response)}\n\n`);
    }
    res.status(202).json({ accepted: true });
  });

  return router;
}

export function getMcpToolSummaries() {
  return MCP_TOOLS.map((t) => ({ name: t.name, description: t.description }));
}
