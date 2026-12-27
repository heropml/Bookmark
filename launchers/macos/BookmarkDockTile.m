#import <AppKit/AppKit.h>
#import <notify.h>

// Bookmark opens the browser and exits. The Dock owns this view independently
// of both the launcher and the background HTTP service.
@interface BookmarkDockTile : NSObject <NSDockTilePlugIn>
@property(nonatomic, strong) NSDockTile *tile;
@end

@implementation BookmarkDockTile {
    int _token;
    BOOL _observing;
}

- (void)refresh {
    if (!self.tile) return;
    NSString *root = NSProcessInfo.processInfo.environment[@"BOOKMARK_APP_SUPPORT"];
    if (!root) root = [NSHomeDirectory() stringByAppendingPathComponent:@"Library/Application Support/Bookmark"];
    NSString *skin = [NSString stringWithContentsOfFile:[root stringByAppendingPathComponent:@"data/.dock-skin"]
                                              encoding:NSASCIIStringEncoding error:nil];
    NSImage *icon = nil;
    if (skin.length && [skin rangeOfString:@"^[a-z]+$" options:NSRegularExpressionSearch].location == 0) {
        NSBundle *plugin = [NSBundle bundleForClass:self.class];
        NSURL *contents = plugin.bundleURL.URLByDeletingLastPathComponent.URLByDeletingLastPathComponent;
        NSURL *url = [skin isEqualToString:@"aurora"]
            ? [contents URLByAppendingPathComponent:@"Resources/AppIcon.icns"]
            : [plugin URLForResource:skin withExtension:@"icns"];
        if (url) icon = [[NSImage alloc] initWithContentsOfURL:url];
        if (!icon.isValid) {
            NSString *path = [NSString stringWithFormat:@"Resources/bookmark/assets/icons/icon-%@.ico", skin];
            icon = [[NSImage alloc] initWithContentsOfURL:[contents URLByAppendingPathComponent:path]];
        }
    }
    // A missing preference or image leaves the original application icon in place.
    NSImageView *view = nil;
    if (icon.isValid) {
        view = [NSImageView imageViewWithImage:icon];
        view.imageScaling = NSImageScaleProportionallyUpOrDown;
        view.autoresizingMask = NSViewWidthSizable | NSViewHeightSizable;
    }
    self.tile.contentView = view;
    [self.tile display];
}

- (void)setDockTile:(NSDockTile *)tile {
    if (_observing) notify_cancel(_token);
    _observing = NO;
    self.tile = tile;
    if (!tile) return;
    __weak BookmarkDockTile *weakSelf = self;
    _observing = notify_register_dispatch("local.bookmark.homepage.dock-skin", &_token,
        dispatch_get_main_queue(), ^(int token) { [weakSelf refresh]; }) == NOTIFY_STATUS_OK;
    [self refresh];
}

- (void)dealloc {
    if (_observing) notify_cancel(_token);
}
@end
