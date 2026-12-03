import ProjectPage from '../../components/ProjectPage/ProjectPage';
import { GerbilTop, GerbilSide } from './GerbilUrdf';
import './Gerbil.css';

function Gerbil() {
    return (
        <ProjectPage
            title="Gerbil Autonomous Robot"
            repo="https://github.com/Domer-Rover/gerbil-software"
        >
            <div className="gb-writeup">
                <p>
                    Gerbil is Domer Rover&apos;s small testbed, where changes get proven before
                    they touch the competition rover. It&apos;s an acrylic deck on two goBILDA
                    drive motors and a rear caster, carrying a Jetson Orin, a RoboClaw motor
                    controller, a 12 V battery, and a ZED 2i camera with an LD19 lidar at the
                    nose. This semester I took it from a robot you could drive by hand to one
                    that navigates on its own.
                </p>
                <p>
                    It started with the wheels. With my sub-lead I wired up the wheel encoders
                    for the first time, counted ticks per wheel turn by hand, and tuned the
                    motor controller&apos;s speed loop. Before that, Gerbil could only guess how
                    far it had moved; afterwards, odometry was measured instead of assumed. I
                    also raised the publishing rates across the stack. The control loop had
                    been capping everything downstream, so control, odometry and the filter
                    now all run together at 50 Hz.
                </p>

                <GerbilTop />

                <p>
                    Next I set up the EKF, the filter that fuses Gerbil&apos;s sensors into one
                    estimate of where it is, and fine-tuned the URDF to the real robot. Instead
                    of trusting spec sheets, we measured: the deck and sensor positions by tape,
                    the wheel size from a 3 m drive, the wheel spacing from a full spin, and the
                    lidar&apos;s true mounting angle.
                </p>

                <GerbilSide />

                <p>
                    Then came tuning the EKF itself. The wheels supply forward speed and the
                    camera&apos;s visual-inertial odometry supplies turning. Along the way I found
                    the camera reporting no uncertainty at all, so the filter trusted it
                    blindly. Odometry tests kept it honest: on a taped 3 m drive the wheel
                    odometry first read 11% long, and after the fixes the wheel geometry agrees
                    with the hardware to within 0.04%.
                </p>
                <p>
                    Finally, the Nav2 parameters. Gerbil turns in place toward its path, then
                    follows it with a pure pursuit controller that slows for tight curves and
                    obstacles. Getting there meant trying a different controller and coming
                    back, and a config review that caught six faults, including a speed floor
                    set equal to the top speed, so the rover never actually slowed down. The
                    last change came from a hallway test with a box in the way: weighting
                    obstacle cost higher made its paths bend away earlier.
                </p>
            </div>
        </ProjectPage>
    );
}

export default Gerbil;
