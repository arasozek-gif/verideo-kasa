import React, { useEffect, useMemo, useState } from 'react';
import { fetchDay } from '../sync';
import { SyncPill } from '../components/SyncPill';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { C, F } from '../theme';
import { Badge, Btn, IconBtn, T, TopBar } from '../ui';
import { IBack, IChevron, IClose, IMail, IMessage, IShare } from '../icons';
import { useApp } from '../state';
import { dayMoves, daySales, getSettings, listProducts } from '../db';
import { addDays, dayKey, longDate } from '../logic/dates';
import { tl } from '../logic/money';
import { buildDay, DayReport, hourRange, reportHtml, reportSheets, summaryText } from '../logic/report';
import { Dest, makePdf, MIME, sendFile, sendText, writeCacheFile, xlsxBytes } from '../files';

export function GunSonu() {
  const { version, bump } = useApp();
  const today = dayKey();
  const [day, setDay] = useState(today);
  const [allSold, setAllSold] = useState(false);
  const [allLow, setAllLow] = useState(false);
  const [send, setSend] = useState(false);

  const r = useMemo(() => {
    const { sales, items } = daySales(day);
    return buildDay(day, sales, items, listProducts(), dayMoves(day));
  }, [day, version]);

  // dükkâna bağlıysa eski bir gün açılınca o günün öbür kasalardaki satışlarını getir
  useEffect(() => {
    if (day < addDays(today, -1)) fetchDay(day).then((changed) => changed && bump());
  }, [day]);

  const [from, to] = hourRange(r.hourly);
  const hours = r.hourly.slice(from, to + 1);
  const peak = Math.max(...hours, 0);
  const sold = allSold ? r.sold : r.sold.slice(0, 5);
  const low = allLow ? r.low : r.low.slice(0, 5);

  return (
    <View style={{ flex: 1 }}>
      <TopBar right={<Btn title="Raporu gönder" kind="primary" height={40} icon={<IShare size={18} color="#fff" />} onPress={() => setSend(true)} />} />
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
        <View style={st.dateRow}>
          <IconBtn label="Önceki gün" onPress={() => setDay(addDays(day, -1))}>
            <IBack size={20} />
          </IconBtn>
          <View style={{ flex: 1, alignItems: 'center' }}>
            <T style={{ fontFamily: F.semibold, fontSize: 20 }}>{day === today ? 'Gün sonu' : day === addDays(today, -1) ? 'Dün' : 'Geçmiş gün'}</T>
            <T style={{ fontSize: 13, color: C.text3 }}>{longDate(day)}</T>
            <View style={{ marginTop: 6 }}>
              <SyncPill />
            </View>
          </View>
          <IconBtn label="Sonraki gün" onPress={() => day < today && setDay(addDays(day, 1))} style={{ opacity: day < today ? 1 : 0.3 }}>
            <IChevron size={20} />
          </IconBtn>
        </View>

        <View style={[st.card, { marginHorizontal: 16 }]}>
          <T style={{ fontSize: 13, color: C.text3 }}>{day === today ? 'Bugünkü ciro' : 'Ciro'}</T>
          <T style={{ fontSize: 34, fontFamily: F.semibold, lineHeight: 40 }}>{tl(r.ciro)}</T>
          <View style={st.stats}>
            <Stat value={String(r.saleCount)} label="satış" />
            <Stat value={String(r.itemCount)} label="ürün satıldı" />
            <Stat value={tl(r.avg)} label="ortalama sepet" />
          </View>
          <T style={{ fontSize: 13, color: C.text3, marginTop: 4 }}>Saat saat satış</T>
          <View style={st.bars} accessibilityLabel="Saat saat satış grafiği">
            {hours.map((v, i) => (
              <View key={i} style={{ flex: 1, height: peak ? Math.max(v > 0 ? 3 : 0, Math.round((v / peak) * 56)) : 0, backgroundColor: v === peak && v > 0 ? C.accent : C.bar, borderTopLeftRadius: 3, borderTopRightRadius: 3 }} />
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 4 }}>
            {hours.map((_, i) => (
              <T key={i} style={st.hour} numberOfLines={1}>{(from + i) % 4 === 0 ? String(from + i).padStart(2, '0') : ''}</T>
            ))}
          </View>
        </View>

        {r.byDevice.length > 1 ? (
          <>
            <View style={st.secHead}>
              <T style={st.secTitle}>Kasa kasa</T>
            </View>
            {r.byDevice.map((d) => (
              <View key={d.name} style={st.row}>
                <T style={{ flex: 1 }} numberOfLines={1}>{d.name}</T>
                <T style={{ fontSize: 13, color: C.text3 }}>{d.count} satış</T>
                <T style={{ width: 104, textAlign: 'right', fontFamily: F.semibold }}>{tl(d.total)}</T>
              </View>
            ))}
          </>
        ) : null}

        <View style={st.secHead}>
          <T style={st.secTitle}>{r.sold.length ? 'En çok satanlar' : 'Satılan ürünler'}</T>
          {r.sold.length > 5 ? (
            <Pressable accessibilityRole="button" onPress={() => setAllSold((v) => !v)} style={st.more}>
              <T style={{ color: C.link, fontSize: 14 }}>{allSold ? 'Kısalt' : `Tüm liste (${r.sold.length})`}</T>
            </Pressable>
          ) : null}
        </View>
        {sold.length ? (
          sold.map((t, i) => (
            <View key={t.name + i} style={st.row}>
              <T style={{ width: 22, fontSize: 13, color: C.text4 }}>{i + 1}</T>
              <T style={{ flex: 1 }} numberOfLines={1}>{t.name}</T>
              <T style={{ fontSize: 13, color: C.text3 }}>{t.qty} adet</T>
              <T style={{ width: 92, textAlign: 'right', fontFamily: F.semibold }}>{tl(t.amount)}</T>
            </View>
          ))
        ) : (
          <T style={st.empty}>Bu gün satış yok.</T>
        )}

        <View style={st.secHead}>
          <T style={st.secTitle}>Stoku azalanlar</T>
          {r.low.length > 5 ? (
            <Pressable accessibilityRole="button" onPress={() => setAllLow((v) => !v)} style={st.more}>
              <T style={{ color: C.link, fontSize: 14 }}>{allLow ? 'Kısalt' : `Tümü (${r.low.length})`}</T>
            </Pressable>
          ) : null}
        </View>
        {low.length ? (
          low.map((p) => (
            <View key={p.id} style={st.row}>
              <T style={{ flex: 1 }} numberOfLines={1}>{p.name}</T>
              {p.stock <= 0 ? <Badge kind="crit">Bitti</Badge> : <Badge kind="warn">{p.stock} kaldı</Badge>}
            </View>
          ))
        ) : (
          <T style={st.empty}>Stoku azalan ürün yok.</T>
        )}
        <T style={{ fontSize: 12, color: C.text4, paddingHorizontal: 16, paddingTop: 8 }}>Stok listesi her zaman şu anki durumu gösterir.</T>
      </ScrollView>
      <SendSheet visible={send} onClose={() => setSend(false)} report={r} />
    </View>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ flex: 1 }}>
      <T style={{ fontFamily: F.semibold, fontSize: 16 }} numberOfLines={1} adjustsFontSizeToFit>{value}</T>
      <T style={{ fontSize: 12, color: C.text3 }}>{label}</T>
    </View>
  );
}

type Format = 'text' | 'pdf' | 'xlsx';

function SendSheet({ visible, onClose, report }: { visible: boolean; onClose: () => void; report: DayReport }) {
  const { showToast } = useApp();
  const [format, setFormat] = useState<Format>('text');
  const [busy, setBusy] = useState(false);
  const settings = useMemo(() => (visible ? getSettings() : null), [visible]);
  const text = useMemo(() => summaryText(report, settings?.shopName ?? ''), [report, settings]);

  const go = async (dest: Dest) => {
    if (!settings || busy) return;
    const subject = `Gün sonu raporu ${longDate(report.day)}${settings.shopName ? ' · ' + settings.shopName : ''}`;
    setBusy(true);
    try {
      if (format === 'text') {
        await sendText(text, dest, { phone: settings.waPhone, email: settings.email, subject });
      } else {
        const base = `GunSonu-${report.day}`;
        const f =
          format === 'pdf'
            ? await makePdf(reportHtml(report, settings.shopName), base + '.pdf')
            : await writeCacheFile(base + '.xlsx', xlsxBytes(reportSheets(report, settings.shopName)));
        if (dest === 'whatsapp') showToast('Açılan listeden WhatsApp\'ı seçin', { kind: 'info' });
        await sendFile(f, format === 'pdf' ? MIME.pdf : MIME.xlsx, dest, { email: settings.email, subject, body: text });
      }
      onClose();
    } catch (e: any) {
      showToast(e?.message || 'Gönderilemedi', { kind: 'warn' });
    } finally {
      setBusy(false);
    }
  };

  const Opt = ({ f, title, sub, children }: { f: Format; title: string; sub: string; children?: React.ReactNode }) => {
    const on = format === f;
    return (
      <Pressable accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => setFormat(f)} style={[st.opt, on ? st.optOn : null]}>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
          <View style={[st.radio, on ? { borderColor: C.accent } : null]}>{on ? <View style={st.radioDot} /> : null}</View>
          <View style={{ flex: 1 }}>
            <T style={{ fontFamily: F.semibold }}>{title}</T>
            <T style={{ fontSize: 13, color: on ? C.accentText : C.text3 }}>{sub}</T>
          </View>
        </View>
        {on ? children : null}
      </Pressable>
    );
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Pressable style={st.dim} onPress={onClose}>
        <Pressable style={st.sheet} onPress={() => {}}>
          <ScrollView contentContainerStyle={{ gap: 12 }}>
            <View style={st.handle} />
            <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>
                <T style={{ fontFamily: F.semibold, fontSize: 18 }}>Gün sonu raporunu gönder</T>
                <T style={{ fontSize: 13, color: C.text3, marginTop: 2 }}>{longDate(report.day)} · ciro {tl(report.ciro)}</T>
              </View>
              <IconBtn label="Kapat" onPress={onClose}>
                <IClose size={20} color={C.text3} />
              </IconBtn>
            </View>
            <T style={{ fontSize: 13, color: C.text3 }}>Ne gönderilsin?</T>
            <Opt f="text" title="Kısa özet" sub="Mesaj olarak gider, dosya açmaya gerek yok">
              <T style={st.preview}>{text}</T>
            </Opt>
            <Opt f="pdf" title="PDF rapor" sub="Satılan tüm ürünler ve stok, yazdırılabilir" />
            <Opt f="xlsx" title="Excel dosyası" sub="Tabloda açıp düzenlemek için" />
            <T style={{ fontSize: 13, color: C.text3 }}>Nereye?</T>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <DestBtn label="WhatsApp" onPress={() => go('whatsapp')} icon={<IMessage size={26} color={C.ok} />} />
              <DestBtn label="E-posta" onPress={() => go('email')} icon={<IMail size={26} color={C.accent} />} />
              <DestBtn label="Diğer" onPress={() => go('other')} icon={<IShare size={26} color={C.text2} />} />
            </View>
            {busy ? <ActivityIndicator color={C.accent} /> : null}
            <T style={{ fontSize: 13, color: C.text3 }}>
              {settings?.waPhone || settings?.email
                ? 'Kayıtlı alıcı Ayarlar\'dan değiştirilebilir. WhatsApp\'ta "Gönder"e bir kez dokunmanız gerekir.'
                : 'Alıcıyı Ayarlar\'dan bir kez kaydederseniz WhatsApp ya da e-posta doğrudan ona açılır.'}
            </T>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function DestBtn({ label, icon, onPress }: { label: string; icon: React.ReactNode; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [st.dest, pressed ? { backgroundColor: C.selected } : null]}>
      {icon}
      <T style={{ fontSize: 14, fontFamily: F.medium }}>{label}</T>
    </Pressable>
  );
}

const st = StyleSheet.create({
  dateRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, paddingVertical: 8 },
  card: { padding: 14, gap: 8, backgroundColor: C.panel, borderWidth: 1, borderColor: C.line, borderRadius: 10 },
  stats: { flexDirection: 'row', gap: 8, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: C.lineSoft },
  bars: { height: 56, flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  hour: { flex: 1, fontFamily: F.mono, fontSize: 11, color: C.text4 },
  secHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 16, paddingBottom: 4 },
  secTitle: { fontFamily: F.semibold, fontSize: 15 },
  more: { paddingVertical: 8 },
  row: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: C.lineSoft },
  empty: { color: C.text4, fontSize: 14, paddingHorizontal: 16, paddingVertical: 10 },
  dim: { flex: 1, backgroundColor: C.overlay, justifyContent: 'flex-end' },
  sheet: { maxHeight: '92%', backgroundColor: C.panel, borderTopLeftRadius: 20, borderTopRightRadius: 20, borderTopWidth: 1, borderColor: C.line, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 28 },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: C.lineStrong, alignSelf: 'center' },
  opt: { padding: 12, borderWidth: 1, borderColor: C.line, borderRadius: 10, gap: 10 },
  optOn: { backgroundColor: C.accentSoft, borderColor: C.accentLine },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: C.lineStrong, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.accent },
  preview: { padding: 10, backgroundColor: C.field, borderRadius: 8, fontFamily: F.mono, fontSize: 12, lineHeight: 19, color: C.text2 },
  dest: { flex: 1, height: 76, alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: C.surface, borderWidth: 1, borderColor: C.lineStrong, borderRadius: 12 },
});
