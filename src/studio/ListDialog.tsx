"use client";
// The shot list: every chosen angle in every chosen size, taken in one go.
import { FileArchive, Plus, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { plural, t } from "@/i18n";
import { fileName, save } from "@/kit";
import { NumberField } from "@/parts/range";
import { useJob } from "@/parts/use-job";
import { views } from "@/stage/framing";
import { longRange, type Order, type PictureKind, pictureKinds, pictureNames, type Shooting } from "@/stage/orders";
import { type Camera, type Format, formats, newId, type StageSet } from "@/stage/set";
import { useLocale } from "@/use-locale";
import { Dialog, Progress } from "./Dialog";
import { Switch } from "./fields";
import { angleNameOf } from "./names";
import { readOrders, writeOrders } from "./orders";
import { titleOf } from "./title";

/** More would not fit into the memory of a phone. */
const most = 60;
const mostOrders = 8;
/** `typed` is the name as it stands in its field, for angles that the visitor has kept. */
type Shot = Shooting & { id: string; typed?: string };

export function ListDialog({ set, onClose, onName }: { set: StageSet; onClose: () => void; onName: (id: string, name: string) => void }) {
  useLocale();
  const job = useJob();
  const [orders, setOrders] = useState(readOrders);
  const [plan, setPlan] = useState(true);
  useEffect(() => writeOrders(orders), [orders]);

  const shots = useMemo<Shot[]>(() => {
    const seen = (camera: Partial<Camera>): Camera => ({ ...set.camera, zoom: 100, x: 0, y: 0, ...camera });
    return [
      { id: "now", name: t("As it is now"), camera: set.camera },
      ...set.angles.map((angle, at) => ({ id: angle.id, name: angleNameOf(angle, at), typed: angle.name, camera: angle.camera })),
      ...Object.entries(views).map(([name, view]) => ({ id: name, name: t(name), camera: seen(view) })),
    ];
  }, [set]);
  const [chosen, setChosen] = useState<readonly string[]>(() => ["now", ...set.angles.map(({ id }) => id)]);

  const wantedShots = shots.filter(({ id }) => chosen.includes(id));
  const wantedOrders = orders.filter(({ on }) => on);
  const count = wantedShots.length * wantedOrders.length;
  const change = (id: string, next: Partial<Order & { on: boolean }>) => setOrders(orders.map((one) => (one.id === id ? { ...one, ...next } : one)));

  const make = () =>
    job.run(async (watch) => {
      const [{ shotList }, { studio }] = await Promise.all([import("@/stage/take"), import("@/stage/studio")]);
      const onProgress = (done: number, share: number) => watch.onProgress((done + share) / count);
      const list = wantedOrders.map((order) => ({ ...order, name: order.name.trim() || order.format.replace(":", "x") }));
      save(await shotList(await studio(), set, wantedShots, list, plan, { signal: watch.signal, onProgress }), fileName(titleOf(set), "zip"));
      onClose();
    }, "The pictures could not be made.");

  const why = !wantedShots.length ? "Choose at least one angle." : !wantedOrders.length ? "Choose at least one size." : count > most ? t("Up to {count} pictures at a time. Leave out an angle or a size.", { count: most }) : "";
  const now = Math.min(count, Math.floor((job.share ?? 0) * count) + 1);
  return (
    <Dialog title="Shot list" onClose={onClose} busy={job.share !== null} className="dialog-list">
      <fieldset className="list-angles" disabled={job.share !== null}>
        <legend>Angles</legend>
        {shots.map((shot) => (
          <div key={shot.id} className="list-angle">
            <input id={`shot-${shot.id}`} type="checkbox" checked={chosen.includes(shot.id)} onChange={(event) => setChosen(event.target.checked ? [...chosen, shot.id] : chosen.filter((id) => id !== shot.id))} aria-label={shot.name} />
            {shot.typed !== undefined ? (
              <input type="text" value={shot.typed} placeholder={shot.name} maxLength={60} aria-label={t("Name of the angle")} data-user-content="" onChange={(event) => onName(shot.id, event.target.value)} />
            ) : (
              <label htmlFor={`shot-${shot.id}`} data-user-content="">
                {shot.name}
              </label>
            )}
          </div>
        ))}
      </fieldset>
      <fieldset className="list-orders" disabled={job.share !== null}>
        <legend>Sizes</legend>
        {orders.map((order) => (
          <div key={order.id} className="list-order" data-off={!order.on || undefined}>
            <input type="checkbox" checked={order.on} aria-label={order.name || t("Size")} onChange={(event) => change(order.id, { on: event.target.checked })} />
            <input type="text" value={order.name} maxLength={40} aria-label={t("Name of the size")} data-user-content="" onChange={(event) => change(order.id, { name: event.target.value })} />
            <select aria-label={t("Image format")} value={order.format} onChange={(event) => change(order.id, { format: event.target.value as Format })}>
              {Object.keys(formats).map((format) => (
                <option key={format}>{format}</option>
              ))}
            </select>
            <NumberField label={t("Longest side")} unit="px" min={longRange[0]} max={longRange[1]} value={order.long} onChange={(long) => change(order.id, { long })} />
            <select aria-label={t("File type")} value={order.kind} onChange={(event) => change(order.id, { kind: event.target.value as PictureKind, clear: order.clear && event.target.value !== "jpeg" })}>
              {pictureKinds.map((kind) => (
                <option key={kind} value={kind}>
                  {pictureNames[kind]}
                </option>
              ))}
            </select>
            <label className="list-clear" title={order.kind === "jpeg" ? t("JPEG replaces transparency with white.") : undefined}>
              <input type="checkbox" checked={order.clear} disabled={order.kind === "jpeg"} onChange={(event) => change(order.id, { clear: event.target.checked })} />
              <span>Transparent</span>
            </label>
            <button type="button" className="icon-button" aria-label={t("Remove {name}", { name: order.name })} onClick={() => setOrders(orders.filter(({ id }) => id !== order.id))}>
              <Trash2 size={17} aria-hidden="true" />
            </button>
          </div>
        ))}
        <button type="button" className="btn" disabled={orders.length >= mostOrders} title={orders.length >= mostOrders ? t("There is room for {count} sizes. Remove one first.", { count: mostOrders }) : undefined} onClick={() => setOrders([...orders, { id: newId(), on: true, name: t("New size"), format: "1:1", long: 1600, kind: "png", clear: false }])}>
          <Plus size={18} aria-hidden="true" />
          Add a size
        </button>
      </fieldset>
      <footer>
        <Switch name="Put the lighting plan in too" checked={plan} onChange={setPlan} />
        {job.share === null ? (
          <>
            <p role="status">{why || plural(count, "{count} picture in one ZIP file", "{count} pictures in one ZIP file")}</p>
            <button type="button" className="btn btn-main" disabled={Boolean(why)} onClick={() => void make()}>
              <FileArchive size={18} aria-hidden="true" />
              Take them all
            </button>
          </>
        ) : (
          <Progress share={job.share} onCancel={job.cancel} text={t("Taking picture {current} of {total}", { current: now, total: count })} />
        )}
      </footer>
    </Dialog>
  );
}
