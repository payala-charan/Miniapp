import { FileText, Flame, Pin } from "lucide-react";

const GEM_FACES = [0, 1, 2, 3];
const BARS = [42, 64, 38, 78, 56, 92, 70];

/** Decorative 3D preview of the app. Reads --px / --py from the landing page. */
export default function HeroScene() {
  return (
    <div className="scene" aria-hidden="true">
      <div className="scene__stage">
        <div className="scene__layer scene__panel">
          <div className="scene__panel-head">
            <span className="scene__dots">
              <i />
              <i />
              <i />
            </span>
            <span>Dashboard</span>
          </div>

          <p className="scene__label">Available balance</p>
          <p className="scene__balance tabular-nums">₹48,250</p>

          <div className="scene__stats">
            <div>
              <span>Income</span>
              <strong className="scene__income">+₹72,000</strong>
            </div>
            <div>
              <span>Expenses</span>
              <strong className="scene__expense">−₹23,750</strong>
            </div>
          </div>

          <div className="scene__bars">
            {BARS.map((height, index) => (
              <i
                key={height}
                style={{ height: `${height}%`, animationDelay: `${index * 70}ms` }}
              />
            ))}
          </div>
        </div>

        <div className="scene__layer scene__gem">
          <div className="gem">
            {GEM_FACES.map((face) => (
              <i key={`t${face}`} className="gem__face gem__face--top" style={{ "--face": face }} />
            ))}
            {GEM_FACES.map((face) => (
              <i key={`b${face}`} className="gem__face gem__face--bottom" style={{ "--face": face }} />
            ))}
          </div>
        </div>

        <div className="scene__layer scene__float scene__float--habit">
          <div className="scene__chip">
            <span className="kpi-card__icon kpi-card__icon--amber">
              <Flame size={20} />
            </span>
            <div>
              <strong>12-day streak</strong>
              <span>Morning walk</span>
            </div>
          </div>
        </div>

        <div className="scene__layer scene__float scene__float--doc">
          <div className="scene__chip">
            <span className="kpi-card__icon kpi-card__icon--blue">
              <FileText size={20} />
            </span>
            <div>
              <strong>Insurance.pdf</strong>
              <span>Saved to Documents</span>
            </div>
          </div>
        </div>

        <div className="scene__layer scene__float scene__float--note">
          <div className="scene__chip">
            <span className="kpi-card__icon kpi-card__icon--purple">
              <Pin size={20} />
            </span>
            <div>
              <strong>Trip ideas</strong>
              <span>Pinned note</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
