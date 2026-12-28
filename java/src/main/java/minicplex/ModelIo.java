package minicplex;

import java.util.Locale;

/** Load a model from an .lp or .mps file (extension, or an explicit format). */
public final class ModelIo {
    private ModelIo() {}

    public enum Format { AUTO, LP, MPS }

    public static Model readFile(String path) { return readFile(path, Format.AUTO); }

    public static Model readFile(String path, Format format) {
        if (format == Format.MPS) return MpsReader.readFile(path);
        if (format == Format.LP) return LpReader.readFile(path);
        String lower = path.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".mps")) return MpsReader.readFile(path);
        return LpReader.readFile(path);
    }
}
