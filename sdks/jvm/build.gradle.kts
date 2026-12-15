plugins {
    `java-library`
    `maven-publish`
}

group = "com.heossi"
version = "1.3.0"

java {
    toolchain { languageVersion.set(JavaLanguageVersion.of(25)) }
    withSourcesJar()
    withJavadocJar()
}

repositories { mavenCentral() }

dependencies {
    testImplementation("org.junit.jupiter:junit-jupiter:5.11.3")
    testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}

tasks.test {
    useJUnitPlatform()
    // The conformance tests invoke the real CLI; pass its location through.
    environment("SAAR_BIN", System.getenv("SAAR_BIN") ?: "")
    testLogging { events("passed", "failed", "skipped") }
}

/**
 * The toolchain is JDK 25, but the published bytecode targets 17. A thin
 * process wrapper has no reason to require the newest runtime, and a Java 25
 * jar would exclude every consumer on 17 or 21. This is a permanent property of
 * a Maven Central release, so it is fixed before the first publish.
 */
tasks.withType<JavaCompile>().configureEach {
    options.release.set(17)
}

/**
 * Central Portal does not accept a Gradle deploy: it takes one signed bundle
 * through its publisher API. So this publishes a Maven repository layout into
 * build/staging-repo, the release script signs every file there, zips it and
 * uploads it to https://central.sonatype.com/api/v1/publisher/upload.
 */
publishing {
    repositories {
        maven {
            name = "staging"
            url = uri(layout.buildDirectory.dir("staging-repo"))
        }
    }
    publications {
        create<MavenPublication>("maven") {
            from(components["java"])
            pom {
                name.set("Saar: Lossless Compression Engine SDK")
                description.set("Saar: Lossless Compression Engine - thin JVM client over the Saar command-line interface")
                url.set("https://saar.heossi.com")
                licenses {
                    license {
                        name.set("Apache-2.0")
                        url.set("https://www.apache.org/licenses/LICENSE-2.0")
                    }
                }
                developers {
                    developer {
                        id.set("heossi")
                        name.set("HEOSSI (PTE.) LTD")
                        url.set("https://www.heossi.com")
                    }
                }
                scm {
                    connection.set("scm:git:https://github.com/heossihq/saar-public.git")
                    developerConnection.set("scm:git:ssh://git@github.com/heossihq/saar-public.git")
                    url.set("https://github.com/heossihq/saar-public")
                }
            }
        }
    }
}
