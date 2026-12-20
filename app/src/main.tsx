import { StrictMode, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Buildings, Plus, SignOut, UsersThree, ClockCounterClockwise,
  Sun, Moon, DownloadSimple, MapPin, PencilSimple, Trash,
  ArrowSquareOut, X, UploadSimple, Key, Eye, EyeSlash, List,
} from "@phosphor-icons/react";
import "./styles.css";
import { createRepo } from "./data/createRepo";
import { compressOutletImage } from "./data/images";
import { mapAdminRows, mapOutletRows, readImportRows, normalizeEgyptianPhone } from "./data/shared";
import type { Outlet, Session } from "./data/types";
import { useAppStore } from "./store";
import { OutletMap } from "./components/OutletMap";

type Tab = "map" | "outlets" | "admins" | "audit";
type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function isAppInstalled(): boolean {
  return window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function App() {
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<Tab>("map");
  const [selected, setSelected] = useState<Outlet | null>(null);
  const [panelOpen, setPanelOpen] = useState(true);
  const [dark, setDark] = useState(() => localStorage.getItem("theme") === "dark");
  const [loginPhone, setLoginPhone] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);
  const [showInstallBanner, setShowInstallBanner] = useState(
    () => !isAppInstalled() && localStorage.getItem("install-banner-dismissed") !== "true",
  );
  const [showInstallHelp, setShowInstallHelp] = useState(false);
  const { repo, session, snapshot, setRepo, setSession, refresh } = useAppStore();

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("theme", dark ? "dark" : "light");
  }, [dark]);

  useEffect(() => {
    const handler = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallPromptEvent);
      setShowInstallBanner(true);
    };
    const installed = () => {
      setInstallEvent(null);
      setShowInstallBanner(false);
      setShowInstallHelp(false);
      localStorage.setItem("install-banner-dismissed", "true");
    };
    window.addEventListener("beforeinstallprompt", handler);
    window.addEventListener("appinstalled", installed);
    return () => {
      window.removeEventListener("beforeinstallprompt", handler);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);

  useEffect(() => {
    void (async () => {
      const instance = await createRepo();
      setRepo(instance);
      const existing = await instance.getSession();
      setSession(existing);
      if (existing) await refresh();
      setReady(true);
    })();
  }, [setRepo, setSession, refresh]);

  useEffect(() => {
    if (session) void refresh();
  }, [session, refresh]);

  if (!ready) return <div className="boot">جارٍ التحميل…</div>;

  if (!session) {
    return (
      <main className="login-page">
        <InstallCallout
          visible={showInstallBanner}
          canInstall={Boolean(installEvent)}
          showHelp={showInstallHelp}
          onInstall={async () => {
            if (!installEvent) { setShowInstallHelp(true); return; }
            await installEvent.prompt();
            const choice = await installEvent.userChoice;
            if (choice.outcome === "accepted") {
              setShowInstallBanner(false);
              localStorage.setItem("install-banner-dismissed", "true");
            }
            setInstallEvent(null);
          }}
          onHelp={() => setShowInstallHelp((value) => !value)}
          onDismiss={() => {
            setShowInstallBanner(false);
            localStorage.setItem("install-banner-dismissed", "true");
          }}
          onCloseHelp={() => setShowInstallHelp(false)}
        />
        <section className="login-card">
          <div className="brand-mark"><Buildings size={34} weight="duotone" /></div>
          <h1>مواقع المنافذ</h1>
          <p>تسجيل الدخول للأدمن فقط</p>
          {repo?.mode === "demo" && (
            <button className="demo-fill" type="button" onClick={() => {
              setLoginPhone("01000000000");
              setLoginPassword("MisrDemo2026!");
            }}>تعبئة حساب التجربة</button>
          )}
          <form onSubmit={async (event) => {
            event.preventDefault();
            setError("");
            try {
              normalizeEgyptianPhone(loginPhone);
              const next = await repo!.signIn(loginPhone, loginPassword);
              setSession(next);
            } catch (cause) { setError(cause instanceof Error ? cause.message : "تعذر تسجيل الدخول."); }
          }}>
            <label>رقم الموبايل
              <input dir="ltr" inputMode="tel" placeholder="01xxxxxxxxx" value={loginPhone} onChange={(event) => setLoginPhone(event.target.value)} />
            </label>
            <label>كلمة المرور
              <div className="password-field">
                <input dir="ltr" type={showPassword ? "text" : "password"} value={loginPassword} onChange={(event) => setLoginPassword(event.target.value)} />
                <button type="button" aria-label="إظهار كلمة المرور" onClick={() => setShowPassword((value) => !value)}>
                  {showPassword ? <EyeSlash /> : <Eye />}
                </button>
              </div>
            </label>
            {error && <div className="alert error">{error}</div>}
            <button className="primary full" type="submit">تسجيل الدخول</button>
          </form>
        </section>
      </main>
    );
  }

  return (
    <div className="app-shell">
      <InstallCallout
        visible={showInstallBanner}
        canInstall={Boolean(installEvent)}
        showHelp={showInstallHelp}
        onInstall={async () => {
          if (!installEvent) { setShowInstallHelp(true); return; }
          await installEvent.prompt();
          const choice = await installEvent.userChoice;
          if (choice.outcome === "accepted") {
            setShowInstallBanner(false);
            localStorage.setItem("install-banner-dismissed", "true");
          }
          setInstallEvent(null);
        }}
        onHelp={() => setShowInstallHelp((value) => !value)}
        onDismiss={() => {
          setShowInstallBanner(false);
          localStorage.setItem("install-banner-dismissed", "true");
        }}
        onCloseHelp={() => setShowInstallHelp(false)}
      />
      <TopBar
        dark={dark}
        session={session}
        canInstall={Boolean(installEvent)}
        onTheme={() => setDark((value) => !value)}
        onInstall={async () => {
          if (!installEvent) return;
          await installEvent.prompt();
          await installEvent.userChoice;
          setInstallEvent(null);
        }}
        onSignOut={() => void (async () => { await repo?.signOut(); setSession(null); })()}
      />
      {notice && <div className="toast">{notice}<button onClick={() => setNotice("")}><X /></button></div>}
      <nav className="tabs">
        <button className={tab === "map" ? "active" : ""} onClick={() => setTab("map")}><MapPin />الخريطة</button>
        <button className={tab === "outlets" ? "active" : ""} onClick={() => setTab("outlets")}><Buildings />المنافذ</button>
        <button className={tab === "admins" ? "active" : ""} onClick={() => setTab("admins")}><UsersThree />الأدمنز</button>
        <button className={tab === "audit" ? "active" : ""} onClick={() => setTab("audit")}><ClockCounterClockwise />السجل</button>
      </nav>
      <main className="workspace">
        {tab === "map" && (
          <section className={`map-layout ${panelOpen ? "open" : "closed"}`}>
            <div className="map-area">
              <OutletMap outlets={snapshot.outlets} selectedId={selected?.id ?? null} onSelect={setSelected} />
              <button className="panel-toggle" type="button" onClick={() => setPanelOpen((value) => !value)}>
                <List /> {panelOpen ? "إغلاق القائمة" : "المنافذ"}
              </button>
            </div>
            {panelOpen && (
              <aside className="map-panel">
                <div className="panel-heading"><h2>المنافذ</h2><button className="icon-button" onClick={() => setSelected(null)}><X /></button></div>
                {selected ? (
                  <OutletDetails outlet={selected} onClose={() => setSelected(null)} onEdit={() => setTab("outlets")} onDelete={async () => {
                    if (!window.confirm(`حذف المنفذ «${selected.name}»؟`)) return;
                    await repo?.deleteOutlet(selected.id); await refresh(); setSelected(null); setNotice("تم حذف المنفذ.");
                  }} />
                ) : (
                  snapshot.outlets.map((outlet) => (
                    <button className="outlet-row" key={outlet.id} onClick={() => setSelected(outlet)}>
                      <span><strong>{outlet.name}</strong><small>{outlet.status}</small></span>
                      <a href={`https://www.google.com/maps?q=${outlet.lat},${outlet.lng}`} target="_blank" rel="noreferrer" onClick={(event) => event.stopPropagation()}><ArrowSquareOut /></a>
                    </button>
                  ))
                )}
              </aside>
            )}
          </section>
        )}
        {tab === "outlets" && <OutletsPage onNotice={setNotice} />}
        {tab === "admins" && <AdminsPage onNotice={setNotice} />}
        {tab === "audit" && <AuditPage onNotice={setNotice} />}
      </main>
    </div>
  );
}

function TopBar({ dark, session, canInstall, onTheme, onInstall, onSignOut }: {
  dark: boolean; session: Session; canInstall: boolean; onTheme: () => void; onInstall: () => void; onSignOut: () => void;
}) {
  return (
    <header className="topbar">
      <div className="brand"><div className="brand-mark small"><Buildings weight="duotone" /></div><strong>مواقع المنافذ</strong></div>
      <div className="top-actions">
        {canInstall && <button className="install" onClick={onInstall}><DownloadSimple />تثبيت التطبيق</button>}
        <button className="icon-button" onClick={onTheme} aria-label="تبديل الثيم">{dark ? <Sun /> : <Moon />}</button>
        <span className="actor">{session.admin.name}</span>
        <button className="icon-button" onClick={onSignOut} aria-label="تسجيل الخروج"><SignOut /></button>
      </div>
    </header>
  );
}

function InstallCallout({ visible, canInstall, showHelp, onInstall, onHelp, onDismiss, onCloseHelp }: {
  visible: boolean;
  canInstall: boolean;
  showHelp: boolean;
  onInstall: () => void;
  onHelp: () => void;
  onDismiss: () => void;
  onCloseHelp: () => void;
}) {
  if (!visible) return null;
  const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  return (
    <aside className="install-callout" role="dialog" aria-label="تثبيت مواقع المنافذ">
      <button className="install-dismiss" type="button" aria-label="إغلاق" onClick={onDismiss}><X /></button>
      <div className="install-callout-icon"><DownloadSimple size={22} /></div>
      <div className="install-callout-copy">
        <strong>ثبّت مواقع المنافذ على جهازك</strong>
        <span>افتحه من الشاشة الرئيسية كتطبيق مستقل.</span>
        {showHelp && (
          <div className="install-help">
            {ios
              ? "في Safari اضغط زر المشاركة، ثم «إضافة إلى الشاشة الرئيسية»."
              : "من قائمة المتصفح اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»."}
            <button type="button" onClick={onCloseHelp}>حسنًا</button>
          </div>
        )}
      </div>
      <button className="primary install-callout-action" type="button" onClick={canInstall ? onInstall : onHelp}>
        {canInstall ? "تثبيت" : "طريقة التثبيت"}
      </button>
    </aside>
  );
}

function OutletDetails({ outlet, onClose, onEdit, onDelete }: {
  outlet: Outlet; onClose: () => void; onEdit: () => void; onDelete: () => void;
}) {
  return (
    <div className="details">
      {outlet.image && <img src={outlet.image} alt={outlet.name} />}
      <h3>{outlet.name}</h3>
      <span className="status">{outlet.status}</span>
      <dl><div><dt>خط العرض</dt><dd>{outlet.lat}</dd></div><div><dt>خط الطول</dt><dd>{outlet.lng}</dd></div></dl>
      <a className="primary full" href={`https://www.google.com/maps?q=${outlet.lat},${outlet.lng}`} target="_blank" rel="noreferrer">اتجاهات جوجل مابس <ArrowSquareOut /></a>
      <div className="detail-actions"><button onClick={onEdit}><PencilSimple />تعديل</button><button className="danger" onClick={onDelete}><Trash />حذف</button><button onClick={onClose}><X />إغلاق</button></div>
    </div>
  );
}

function OutletsPage({ onNotice }: { onNotice: (value: string) => void }) {
  const { repo, snapshot, refresh } = useAppStore();
  const [editing, setEditing] = useState<Outlet | null>(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [status, setStatus] = useState("متاح");
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [image, setImage] = useState("");
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const start = (outlet?: Outlet) => {
    setEditing(outlet ?? null); setName(outlet?.name ?? ""); setStatus(outlet?.status ?? "متاح");
    setLat(outlet ? String(outlet.lat) : ""); setLng(outlet ? String(outlet.lng) : "");
    setImage(outlet?.image ?? ""); setError(""); setOpen(true);
  };
  return (
    <div className="page">
      <div className="page-heading">
        <div><h1>المنافذ</h1><p>{snapshot.outlets.length} منفذ مسجل</p></div>
        <div className="heading-actions">
          <label className="secondary file-button"><UploadSimple />استيراد XLSX/CSV
            <input type="file" accept=".xlsx,.xls,.csv,.txt" onChange={async (event) => {
              const file = event.target.files?.[0]; if (!file) return;
              try {
                const rows = await readImportRows(file);
                await repo?.importOutlets(mapOutletRows(rows)); await refresh();
                onNotice("تم استيراد المنافذ وتحديث الملفات المطابقة بالاسم.");
              } catch (cause) { setError(cause instanceof Error ? cause.message : "تعذر الاستيراد."); }
            }} />
          </label>
          <button className="primary" onClick={() => start()}><Plus />إضافة منفذ</button>
        </div>
      </div>
      {error && <div className="alert error">{error}</div>}
      {open && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
          <form className="modal" onSubmit={async (event) => {
            event.preventDefault(); setError("");
            const latitude = Number(lat); const longitude = Number(lng);
            if (!name.trim() || !Number.isFinite(latitude) || !Number.isFinite(longitude)) { setError("تحقق من الاسم والإحداثيات."); return; }
            try {
              await repo?.saveOutlet({ name: name.trim(), status, lat: latitude, lng: longitude, image }, editing?.id);
              await refresh(); setOpen(false); onNotice(editing ? "تم تعديل المنفذ." : "تم إنشاء المنفذ.");
            } catch (cause) { setError(cause instanceof Error ? cause.message : "تعذر الحفظ."); }
          }}>
            <div className="modal-heading"><h2>{editing ? "تعديل منفذ" : "إضافة منفذ"}</h2><button type="button" onClick={() => setOpen(false)}><X /></button></div>
            <label>اسم المنفذ<input value={name} onChange={(event) => setName(event.target.value)} /></label>
            <label>الحالة<input value={status} onChange={(event) => setStatus(event.target.value)} /></label>
            <div className="grid-two"><label>خط العرض<input dir="ltr" type="number" step="any" value={lat} onChange={(event) => setLat(event.target.value)} /></label><label>خط الطول<input dir="ltr" type="number" step="any" value={lng} onChange={(event) => setLng(event.target.value)} /></label></div>
            <label>صورة المنفذ
              <input ref={fileRef} type="file" accept="image/*" onChange={async (event) => {
                const file = event.target.files?.[0]; if (!file) return;
                try { setImage(await compressOutletImage(file)); } catch (cause) { setError(cause instanceof Error ? cause.message : "تعذر ضغط الصورة."); }
              }} />
            </label>
            {image && <img className="form-preview" src={image} alt="معاينة" />}
            {error && <div className="alert error">{error}</div>}
            <button className="primary full" type="submit">حفظ المنفذ</button>
          </form>
        </div>
      )}
      <div className="table-card">
        {snapshot.outlets.map((outlet) => (
          <div className="outlet-table-row" key={outlet.id}>
            {outlet.image ? <img src={outlet.image} alt="" /> : <div className="image-placeholder"><MapPin /></div>}
            <div className="outlet-name"><strong>{outlet.name}</strong><small>{outlet.status}</small></div>
            <a className="secondary" href={`https://www.google.com/maps?q=${outlet.lat},${outlet.lng}`} target="_blank" rel="noreferrer">اتجاهات <ArrowSquareOut /></a>
            <button className="icon-button" onClick={() => start(outlet)}><PencilSimple /></button>
            <button className="icon-button danger" onClick={async () => {
              if (!window.confirm(`حذف المنفذ «${outlet.name}»؟`)) return;
              await repo?.deleteOutlet(outlet.id); await refresh(); onNotice("تم حذف المنفذ.");
            }}><Trash /></button>
          </div>
        ))}
      </div>
    </div>
  );
}

function AdminsPage({ onNotice }: { onNotice: (value: string) => void }) {
  const { repo, snapshot, refresh } = useAppStore();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"active" | "deleted">("active");
  const [ownPasswordOpen, setOwnPasswordOpen] = useState(false);
  const [ownPassword, setOwnPassword] = useState("");

  return (
    <div className="page">
      <div className="page-heading"><div><h1>الأدمنز</h1><p>إدارة حسابات الإدارة</p></div>
        <button className="secondary" onClick={() => setOwnPasswordOpen(true)}><Key />تغيير باسووردي</button>
      </div>
      <div className="admin-layout">
        <form className="form-card" onSubmit={async (event) => {
          event.preventDefault(); setError("");
          try {
            const result = await repo?.addAdmin({ name, phone, password: password || undefined });
            await refresh(); setName(""); setPhone(""); setPassword("");
            onNotice(result ? `تمت الإضافة. رقم الدخول: ${result.phone}` : "تمت الإضافة.");
          } catch (cause) { setError(cause instanceof Error ? cause.message : "تعذر الإضافة."); }
        }}>
          <h2>إضافة أدمن</h2>
          <label>الاسم<input value={name} onChange={(event) => setName(event.target.value)} /></label>
          <label>رقم الموبايل<input dir="ltr" inputMode="tel" placeholder="01xxxxxxxxx" value={phone} onChange={(event) => setPhone(event.target.value)} /></label>
          <label>الباسورد (اختياري)<input dir="ltr" type="password" value={password} onChange={(event) => setPassword(event.target.value)} /></label>
          {error && <div className="alert error">{error}</div>}
          <button className="primary full" type="submit">إضافة</button>
          <label className="secondary file-button"><UploadSimple />استيراد CSV/Excel
            <input type="file" accept=".xlsx,.xls,.csv,.txt" onChange={async (event) => {
              const file = event.target.files?.[0]; if (!file) return;
              try {
                for (const admin of mapAdminRows(await readImportRows(file))) await repo?.addAdmin(admin);
                await refresh(); onNotice("تم استيراد الأدمنز.");
              } catch (cause) { setError(cause instanceof Error ? cause.message : "تعذر الاستيراد."); }
            }} />
          </label>
        </form>
        <div className="table-card grow">
          <div className="subtabs"><button className={tab === "active" ? "active" : ""} onClick={() => setTab("active")}>النشطون</button><button className={tab === "deleted" ? "active" : ""} onClick={() => setTab("deleted")}>المحذوفون</button></div>
          {snapshot.admins.filter((admin) => tab === "deleted" ? admin.status === "deleted" : admin.status !== "deleted").map((admin) => (
            <div className="admin-row" key={admin.id}>
              <div><strong>{admin.name}</strong><small dir="ltr">{admin.phone}</small></div>
              {tab === "active" ? (
                <>
                  <button className="secondary" onClick={async () => { await repo?.setAdminStatus(admin.id, admin.status === "disabled" ? "active" : "disabled"); await refresh(); }}>{admin.status === "disabled" ? "تفعيل" : "تعطيل"}</button>
                  <button className="icon-button danger" onClick={async () => { if (!window.confirm(`حذف «${admin.name}»؟`)) return; await repo?.deleteAdmin(admin.id); await refresh(); }}><Trash /></button>
                </>
              ) : <button className="secondary" onClick={async () => { await repo?.restoreAdmin(admin.id); await refresh(); onNotice("تم استرجاع الأدمن."); }}>استرجاع</button>}
            </div>
          ))}
        </div>
      </div>
      {ownPasswordOpen && <div className="modal-backdrop"><form className="modal" onSubmit={async (event) => { event.preventDefault(); try { await repo?.changeOwnPassword(ownPassword); setOwnPasswordOpen(false); onNotice("تم تحديث كلمة المرور."); } catch (cause) { setError(cause instanceof Error ? cause.message : "تعذر التحديث."); } }}>
        <div className="modal-heading"><h2>تغيير كلمة المرور</h2><button type="button" onClick={() => setOwnPasswordOpen(false)}><X /></button></div>
        <label>كلمة المرور الجديدة<input type="password" dir="ltr" value={ownPassword} onChange={(event) => setOwnPassword(event.target.value)} /></label>
        {error && <div className="alert error">{error}</div>}<button className="primary full" type="submit">حفظ</button>
      </form></div>}
    </div>
  );
}

function AuditPage({ onNotice }: { onNotice: (value: string) => void }) {
  const { repo, snapshot, refresh } = useAppStore();
  return (
    <div className="page">
      <div className="page-heading"><div><h1>سجل التعديلات</h1><p>كل عملية قابلة للتراجع</p></div></div>
      <div className="table-card">
        {snapshot.audit.map((entry) => (
          <div className="audit-row" key={entry.id}>
            <div className="audit-dot" />
            <div className="audit-content"><strong>{entry.action}</strong><p>{entry.description}</p><small>{entry.actorName} • {new Date(entry.createdAt).toLocaleString("ar-EG")}</small></div>
            {entry.undoneAt ? <span className="undo-state">تم التراجع</span> : <button className="secondary" disabled={entry.action === "تراجع"} onClick={async () => {
              if (!window.confirm("تطبيق التراجع عن هذه العملية؟")) return;
              await repo?.undo(entry); await refresh(); onNotice("تم التراجع وتسجيل العملية في السجل.");
            }}>تراجع</button>}
          </div>
        ))}
      </div>
    </div>
  );
}

const root = document.getElementById("root");
if (!root) throw new Error("عنصر التطبيق غير موجود.");
createRoot(root).render(<StrictMode><App /></StrictMode>);
