/*
 * Gerbil's URDF, drawn top-down and from the side. Every number comes from
 * gerbil_description/urdf/mobile_base.xacro, in millimetres, in base_link
 * coordinates: +x forward, +y left, z up, origin at the wheel axle midpoint.
 */

const P = (() => {
    const base_length = 609.6, base_width = 304.8, axle_from_front = 21.984;
    const chassis_x = -(base_length / 2 - axle_from_front);
    const base_thickness = 5.08, base_clearance = 63.5;
    const wheel_radius = 47.41, wheel_length = 31.95, wheel_separation = 440;
    const deck_z = base_clearance - wheel_radius;
    const deck_top = deck_z + base_thickness;
    const caster_radius = 25.4;
    const caster_x = chassis_x - (base_length / 2 - 50.8);
    const lidar_x = chassis_x + base_length / 2 - 38.1;
    const lidar_z = deck_top + 152.4;
    const lidar_housing = 45;
    const camera_depth = 33, camera_height = 30, camera_width = 175;
    const camera_x = chassis_x + base_length / 2 - camera_depth / 2;
    const camera_z = lidar_z - lidar_housing / 2 - 1 - camera_height / 2;
    const mount_height = camera_z - camera_height / 2 - deck_top;
    const motor_d = 37, motor_l = 95;
    const motor_y = wheel_separation / 2 - wheel_length / 2 - motor_l / 2;
    return {
        base_length, base_width, chassis_x, deck_z, deck_top, base_thickness,
        wheel_radius, wheel_length, wheel_separation, caster_radius, caster_x,
        lidar_x, lidar_z, lidar_housing, camera_depth, camera_height, camera_width,
        camera_x, camera_z, mount_height, motor_d, motor_l, motor_y,
        // On-deck boxes: [label, x, y, sx, sy, sz]
        deck: [
            ['jetson', chassis_x - 210, -70, 110, 90, 50],
            ['dc-dc', chassis_x - 210, 70, 100, 70, 40],
            ['roboclaw', chassis_x - 70, 0, 100, 100, 30],
            ['battery', chassis_x + 80, 0, 170, 90, 80],
        ],
        footprint: [[-590, -240], [-590, 240], [50, 240], [50, -240]],
    };
})();

const box = (cx, cy, w, h, props = {}) => (
    <rect x={cx - w / 2} y={cy - h / 2} width={w} height={h} {...props} />
);

function Leader({ from, to, label, anchor = 'start' }) {
    const dx = anchor === 'start' ? 6 : anchor === 'end' ? -6 : 0;
    const dy = anchor === 'middle' ? (to[1] > from[1] ? 16 : -6) : 5;
    return (
        <g className="urdf-leader">
            <polyline points={`${from[0]},${from[1]} ${to[0]},${to[1]}`} />
            <circle cx={from[0]} cy={from[1]} r="3.5" />
            <text x={to[0] + dx} y={to[1] + dy} textAnchor={anchor}>{label}</text>
        </g>
    );
}

// Top view: svg x = base x, svg y = -base y.
function TopView() {
    const { chassis_x, base_length, base_width, wheel_radius, wheel_length, wheel_separation } = P;
    const wy = wheel_separation / 2;
    return (
        <svg className="urdf-svg" viewBox="-700 -330 1000 660" role="img" aria-label="Gerbil URDF, top view">
            <polygon className="urdf-footprint" points={P.footprint.map(([x, y]) => `${x},${-y}`).join(' ')} />
            <text className="urdf-note" x={-590} y={-252}>nav2 footprint</text>

            {box(chassis_x, 0, base_length, base_width, { className: 'urdf-deck' })}

            {/* Motors run inboard under the deck. */}
            {[1, -1].map(s => box(0, -s * P.motor_y, P.motor_d, P.motor_l, { key: s, className: 'urdf-hidden' }))}

            {P.deck.map(([label, x, y, sx, sy]) => (
                <g key={label}>
                    {box(x, -y, sx, sy, { className: 'urdf-part' })}
                    <text className="urdf-in" x={x} y={-y + 6} textAnchor="middle">{label}</text>
                </g>
            ))}

            {box(P.chassis_x, 0, 30, 30, { className: 'urdf-part urdf-dashed' })}
            {box(P.camera_x, 0, 60, 100, { className: 'urdf-part' })}
            {box(P.camera_x, 0, P.camera_depth, P.camera_width, { className: 'urdf-solid' })}
            <circle className="urdf-part" cx={P.lidar_x} cy={0} r={35} />

            {[1, -1].map(s => box(0, -s * wy, wheel_radius * 2, wheel_length, { key: s, className: 'urdf-solid' }))}
            {/* Caster is screwed under the deck. */}
            <circle className="urdf-hidden" cx={P.caster_x} cy={0} r={P.caster_radius} />

            {/* base_link axes */}
            <g className="urdf-axes">
                <line x1="0" y1="0" x2="70" y2="0" />
                <line x1="0" y1="0" x2="0" y2="-70" />
                <text x="76" y="-6">x</text>
                <text x="6" y="-76">y</text>
            </g>

            <Leader from={[0, -wy]} to={[0, -300]} label="left_wheel_link" anchor="middle" />
            <Leader from={[0, wy]} to={[0, 300]} label="right_wheel_link" anchor="middle" />
            <Leader from={[P.caster_x, 0]} to={[P.caster_x, 300]} label="caster_wheel_link" anchor="middle" />
            <Leader from={[P.chassis_x, 0]} to={[P.chassis_x + 20, -300]} label="imu_link" anchor="middle" />
            <Leader from={[P.lidar_x, -20]} to={[110, -150]} label="laser_frame" />
            <Leader from={[P.camera_x + 10, 70]} to={[110, 150]} label="zed_camera_link" />
            <Leader from={[0, 0]} to={[110, 20]} label="base_link" />
        </svg>
    );
}

// Side view: svg x = base x, svg y = -base z.
function SideView() {
    const { chassis_x, base_length, deck_z, base_thickness, deck_top, wheel_radius } = P;
    const ground = wheel_radius;
    return (
        <svg className="urdf-svg" viewBox="-700 -250 1000 330" role="img" aria-label="Gerbil URDF, side view">
            <line className="urdf-ground" x1="-680" y1={ground} x2="280" y2={ground} />

            <rect className="urdf-solid" x={chassis_x - base_length / 2} y={-(deck_z + base_thickness)} width={base_length} height={base_thickness} />
            {P.deck.map(([label, x, , sx, , sz]) => (
                <rect key={label} className="urdf-part" x={x - sx / 2} y={-(deck_top + sz)} width={sx} height={sz} />
            ))}
            <rect className="urdf-part" x={P.camera_x - 30} y={-(deck_top + P.mount_height)} width={60} height={P.mount_height} />
            <rect className="urdf-solid" x={P.camera_x - P.camera_depth / 2} y={-(P.camera_z + P.camera_height / 2)} width={P.camera_depth} height={P.camera_height} />
            <rect className="urdf-part" x={P.lidar_x - 35} y={-(P.lidar_z + P.lidar_housing / 2)} width={70} height={P.lidar_housing} />
            <line className="urdf-scan" x1={P.lidar_x - 120} y1={-P.lidar_z} x2={P.lidar_x + 260} y2={-P.lidar_z} />

            <circle className="urdf-part" cx={0} cy={0} r={wheel_radius} />
            <circle className="urdf-solid" cx={0} cy={0} r={5} />
            <circle className="urdf-solid" cx={P.caster_x} cy={-(P.caster_radius - wheel_radius)} r={P.caster_radius} />

            <Leader from={[P.lidar_x + 35, -P.lidar_z]} to={[110, -205]} label="ld19 lidar" />
            <Leader from={[P.camera_x + 16, -P.camera_z]} to={[110, -125]} label="zed2i" />
            <Leader from={[0, 0]} to={[110, -40]} label="axle / base_link" />
            <Leader from={[P.deck[3][1], -(deck_top + 40)]} to={[P.deck[3][1], -205]} label="battery" anchor="middle" />
            <Leader from={[P.deck[2][1], -(deck_top + 15)]} to={[P.deck[2][1] - 30, -150]} label="roboclaw" anchor="middle" />
            <Leader from={[P.deck[0][1], -(deck_top + 25)]} to={[P.deck[0][1], -205]} label="jetson" anchor="middle" />
            <text className="urdf-note" x={-680} y={ground - 8}>ground</text>
        </svg>
    );
}

export function GerbilTop() {
    return (
        <figure className="urdf">
            <TopView />
        </figure>
    );
}

export function GerbilSide() {
    return (
        <figure className="urdf">
            <SideView />
        </figure>
    );
}
