package modulbox;

import com.uprfvx.random.GameRandomizer;
import com.uprfvx.random.Settings;
import com.uprfvx.romio.MiscTweak;
import com.uprfvx.romio.RootPath;
import com.uprfvx.romio.gamedata.ExpCurve;
import com.uprfvx.romio.gamedata.GenRestrictions;
import com.uprfvx.romio.romhandlers.RomHandler;
import com.uprfvx.romio.romio.RomOpener;

import java.io.*;
import java.lang.reflect.Method;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;

/**
 * Brücke zwischen Modulbox und dem Universal Pokemon Randomizer FVX (GPL-3.0).
 * Aufruf: modulbox.Start (pruefen | wuerfeln) auftrag.txt
 * Der Auftrag ist eine Textdatei (UTF-8) mit Zeilen name=wert. @rom, @ziel, @log und @seed sind Angaben zum Lauf,
 * "tweak" zählt Extras auf, alles andere heißt wie der Setter in Settings ohne "set".
 * Antwort auf der letzten Zeile: "OK <Prüfwert>" oder "FEHLER <Art> <Text>".
 */
public class Start {
    static class Fehler extends Exception { final String art; Fehler(String art, String t) { super(t); this.art = art; } }

    @SuppressWarnings({"unchecked", "rawtypes"})
    static void setze(Settings s, String name, String wert) throws Exception {
        if (name.equals("tweak")) {
            int m = 0;
            for (String t : wert.split(",")) if (!t.isBlank()) m |= MiscTweak.class.getField(t.trim()).get(null) instanceof MiscTweak x ? x.getValue() : 0;
            s.setCurrentMiscTweaks(m);
            return;
        }
        if (name.equals("Generationen")) {
            GenRestrictions r = new GenRestrictions(0);
            for (String t : wert.split(",")) r.setGenAllowed(Integer.parseInt(t), true);
            s.setCurrentRestrictions(r);
            s.setLimitPokemon(true);
            return;
        }
        for (Method m : Settings.class.getMethods()) {
            if (!m.getName().equals("set" + name) || m.getParameterCount() != 1 || m.isVarArgs()) continue;
            Class<?> t = m.getParameterTypes()[0];
            Object o;
            if (t == boolean.class) {
                if (!wert.equals("true") && !wert.equals("false")) throw new Fehler("einstellung", name + "=" + wert);
                o = wert.equals("true");
            } else if (t == int.class) o = Integer.parseInt(wert);
            else if (t.isEnum()) o = Enum.valueOf((Class<Enum>) t, wert);
            else continue;
            m.invoke(s, o);
            return;
        }
        throw new Fehler("einstellung", "Unbekannt: " + name);
    }

    public static void main(String[] a) {
        PrintStream aus = new PrintStream(new FileOutputStream(FileDescriptor.out), true, StandardCharsets.UTF_8);
        System.setOut(System.err);
        int code = 1;
        try {
            Map<String, String> lauf = new HashMap<>();
            Settings s = new Settings();
            for (String z : Files.readAllLines(Path.of(a[1]), StandardCharsets.UTF_8)) {
                if (z.isBlank()) continue;
                int i = z.indexOf('=');
                String k = z.substring(0, i), v = z.substring(i + 1);
                if (k.startsWith("@")) lauf.put(k.substring(1), v); else setze(s, k, v);
            }
            if (a[0].equals("pruefen")) { aus.println("OK 0"); System.exit(0); }
            RootPath.path = Path.of("").toAbsolutePath() + File.separator;
            RomOpener.Results r = new RomOpener(1, 2, 3, 4, 5).openRomFile(new File(lauf.get("rom")));
            if (!r.wasOpeningSuccessful()) throw new Fehler("rom", String.valueOf(r.getFailType()));
            RomHandler rom = r.getRomHandler();
            aus.println("ROM " + rom.getROMName());
            aus.println("UNVERAENDERT " + rom.isRomValid(null));
            if (s.isStandardizeEXPCurves()) s.setSelectedEXPCurve(ExpCurve.MEDIUM_FAST);
            s.tweakForRom(rom);
            ByteArrayOutputStream log = new ByteArrayOutputStream();
            GameRandomizer g = new GameRandomizer(s, null, rom, ResourceBundle.getBundle("com/uprfvx/random/gui/Bundle"), false);
            GameRandomizer.Results e = g.randomize(lauf.get("ziel"), new PrintStream(log, true, StandardCharsets.UTF_8), Long.parseLong(lauf.get("seed")));
            if (!e.wasSaveSuccessful()) throw e.getException();
            Files.write(Path.of(lauf.get("log")), log.toByteArray());
            aus.println("OK " + e.getCheckValue());
            code = 0;
        } catch (Fehler e) {
            aus.println("FEHLER " + e.art + " " + e.getMessage());
        } catch (Throwable e) {
            e.printStackTrace();
            aus.println("FEHLER " + (e.getClass().getSimpleName().equals("RandomizationException") ? "wuerfeln" : "intern") + " " + String.valueOf(e.getMessage()).replaceAll("\\s+", " "));
        }
        System.exit(code);
    }
}
